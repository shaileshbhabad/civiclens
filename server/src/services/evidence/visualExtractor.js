/**
 * CivicLens Independent Visual Evidence Extractor (Phase 2B)
 * Extracts objective visual features from photographs without category priors or text contamination.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import Groq from 'groq-sdk';
import { localVisionService } from '../localVisionService.js';
import {
  CANONICAL_SUBCATEGORIES,
  isValidSubcategory
} from '../../taxonomy/canonicalTaxonomy.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class VisualExtractor {
  constructor() {
    this.client = null;
    this.groqApiKey = process.env.GROQ_API_KEY || '';
    this.activeApiKey = null;
  }

  getClient() {
    const key = (process.env.GROQ_API_KEY || this.groqApiKey || '').trim();
    if (key && key.startsWith('gsk_')) {
      if (!this.client || this.activeApiKey !== key) {
        this.activeApiKey = key;
        this.client = new Groq({ apiKey: key });
      }
      return this.client;
    }
    return null;
  }

  /**
   * Resolve an image input into a raw Buffer
   * @param {string} imageInput
   * @returns {Promise<Buffer|null>}
   */
  async resolveImageBuffer(imageInput) {
    if (!imageInput || typeof imageInput !== 'string') return null;

    try {
      if (imageInput.startsWith('data:image/')) {
        const base64Data = imageInput.split(';base64,').pop();
        return Buffer.from(base64Data, 'base64');
      }

      if (imageInput.startsWith('/images/')) {
        const clientPath = path.resolve(__dirname, '../../../../client/public' + imageInput);
        if (fs.existsSync(clientPath)) {
          return fs.readFileSync(clientPath);
        }
      }

      if (imageInput.startsWith('http://') || imageInput.startsWith('https://')) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        try {
          const response = await fetch(imageInput, { signal: controller.signal });
          const arrayBuf = await response.arrayBuffer();
          return Buffer.from(arrayBuf);
        } finally {
          clearTimeout(timeout);
        }
      }

      if (fs.existsSync(imageInput)) {
        return fs.readFileSync(imageInput);
      }

      return null;
    } catch (err) {
      console.warn('[VisualExtractor] Image resolve warning:', err.message);
      return null;
    }
  }

  /**
   * Assess image usability, sharpness, and brightness via Sharp
   * @param {Buffer} buffer
   * @returns {Promise<Object>}
   */
  async assessQuality(buffer) {
    try {
      const metadata = await sharp(buffer).metadata();
      const stats = await sharp(buffer).stats();

      const width = metadata.width || 0;
      const height = metadata.height || 0;
      const mimeType = `image/${metadata.format || 'jpeg'}`;
      const brightnessScore = stats.channels[0]?.mean != null
        ? Math.round(stats.channels[0].mean)
        : null;

      // Calculate Laplacian variance for sharpness/blur detection
      let blurScore = null;
      let isBlurry = false;
      try {
        const lap = await sharp(buffer)
          .greyscale()
          .convolve({
            width: 3,
            height: 3,
            kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0]
          })
          .stats();

        if (lap.channels[0]?.stdev != null) {
          blurScore = Math.round(Math.pow(lap.channels[0].stdev, 2) * 10) / 10;
          // Laplacian variance threshold below 25 indicates severe motion/optical blur
          if (blurScore < 25.0) {
            isBlurry = true;
          }
        }
      } catch (blurErr) {
        console.warn('[VisualExtractor] Laplacian convolution warning:', blurErr.message);
      }

      const isTooDark = brightnessScore !== null && brightnessScore < 15;
      const isOverexposed = brightnessScore !== null && brightnessScore > 245;
      const isTooSmall = width < 80 || height < 80;

      const isUsable = !isTooSmall && !isTooDark && !isOverexposed && !isBlurry;

      const flags = [];
      if (isTooSmall) flags.push('IMAGE_TOO_SMALL');
      if (isTooDark) flags.push('IMAGE_UNDEREXPOSED');
      if (isOverexposed) flags.push('IMAGE_OVEREXPOSED');
      if (isBlurry) flags.push('IMAGE_EXCESSIVE_BLUR');

      return {
        isUsable,
        width,
        height,
        mimeType,
        blurScore,
        brightnessScore,
        flags
      };
    } catch (err) {
      return {
        isUsable: false,
        width: 0,
        height: 0,
        mimeType: 'application/octet-stream',
        blurScore: null,
        brightnessScore: null,
        flags: ['IMAGE_CORRUPT_OR_UNREADABLE']
      };
    }
  }

  /**
   * Run independent visual extraction on an image
   * @param {string} imageInput
   * @returns {Promise<Object>}
   */
  async extract(imageInput) {
    const startTime = Date.now();

    if (!imageInput || typeof imageInput !== 'string') {
      return {
        status: 'NOT_APPLICABLE',
        provenance: {
          extractorName: 'CivicLens_VisualExtractor',
          extractorVersion: '2.0.0',
          executionStatus: 'NOT_APPLICABLE',
          executionDurationMs: 0
        },
        imageQuality: null,
        localClassifier: null,
        cloudVLM: null,
        primarySubcategory: null,
        candidateSubcategories: [],
        secondarySubcategories: [],
        rawModelConfidence: null,
        defectDetected: null,
        visualHazardIdentified: null
      };
    }

    const buffer = await this.resolveImageBuffer(imageInput);
    if (!buffer || buffer.length < 50) {
      return {
        status: 'INSUFFICIENT_EVIDENCE',
        provenance: {
          extractorName: 'CivicLens_VisualExtractor',
          extractorVersion: '2.0.0',
          executionStatus: 'INSUFFICIENT_EVIDENCE',
          executionDurationMs: Date.now() - startTime,
          errorMessage: 'Unable to decode image buffer or buffer too small'
        },
        imageQuality: { isUsable: false, flags: ['BUFFER_EMPTY_OR_UNRESOLVABLE'] },
        localClassifier: null,
        cloudVLM: null,
        primarySubcategory: 'UNKN-GENR',
        candidateSubcategories: [],
        secondarySubcategories: [],
        rawModelConfidence: null,
        defectDetected: null,
        visualHazardIdentified: null
      };
    }

    // Assess quality
    const imageQuality = await this.assessQuality(buffer);
    if (!imageQuality.isUsable) {
      return {
        status: 'INSUFFICIENT_EVIDENCE',
        provenance: {
          extractorName: 'CivicLens_VisualExtractor',
          extractorVersion: '2.0.0',
          executionStatus: 'INSUFFICIENT_EVIDENCE',
          executionDurationMs: Date.now() - startTime,
          errorMessage: `Image quality unsuitable: ${imageQuality.flags.join(', ')}`
        },
        imageQuality,
        localClassifier: null,
        cloudVLM: null,
        primarySubcategory: 'UNKN-GENR',
        candidateSubcategories: [],
        secondarySubcategories: [],
        rawModelConfidence: null,
        defectDetected: null,
        visualHazardIdentified: null
      };
    }

    // Preprocess optimized JPEG for model intake (max 1024x1024, 80% quality)
    let optimizedBase64 = null;
    try {
      const optimizedBuffer = await sharp(buffer)
        .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer();
      optimizedBase64 = `data:image/jpeg;base64,${optimizedBuffer.toString('base64')}`;
    } catch (e) {
      console.warn('[VisualExtractor] Preprocessing warning, using raw buffer:', e.message);
      optimizedBase64 = `data:image/jpeg;base64,${buffer.toString('base64')}`;
    }

    // 1. Local MobileNetV3 Screening (binary pothole/garbage model)
    let localClassifier = null;
    try {
      const localResult = await localVisionService.predict(optimizedBase64);
      if (localResult && !localResult.error) {
        localClassifier = {
          predictedClass: localResult.predictedClass,
          rawLogitScore: typeof localResult.confidence === 'number' ? localResult.confidence : null,
          defectDetected: Boolean(localResult.defectDetected)
        };
      }
    } catch (err) {
      console.warn('[VisualExtractor] Local screening non-fatal error:', err.message);
    }

    // 2. Neutral Cloud Vision Inspection via Groq Vision
    let cloudVLM = null;
    let cloudVLMError = null;
    let primarySubcategory = 'UNKN-GENR';
    let candidateSubcategories = [];
    let secondarySubcategories = [];
    let rawModelConfidence = null;
    let defectDetected = null;
    let visualHazardIdentified = null;

    const client = this.getClient();
    if (!client) {
      cloudVLMError = 'GROQ_API_KEY_NOT_CONFIGURED';
    } else {
      try {
        const allowedSubcats = Object.keys(CANONICAL_SUBCATEGORIES).filter(k => k !== 'UNKN-GENR');
        const neutralPrompt = `You are an expert municipal infrastructure visual surveyor.
Examine this photograph independently without any external bias or pre-conceived category.

CANONICAL MUNICIPAL SUBCATEGORIES:
${allowedSubcats.map(id => `- ${id}: ${CANONICAL_SUBCATEGORIES[id].nameEn} (${CANONICAL_SUBCATEGORIES[id].nameMr})`).join('\n')}
- UNKN-GENR: Non-municipal scene, indoor, clean road, selfie, animal, private issue, or unclassifiable.

TASKS:
1. Determine if a public outdoor municipal civic defect is visible in the physical scene.
   If the scene is a clean street, indoor room, personal vehicle, or non-civic object, set "defectDetected": false and "primarySubcategory": "UNKN-GENR".
2. If a defect is visible, classify it into the single most fitting subcategory from the canonical list above.
3. If multiple defects are visible, identify the primary (highest life-hazard) and list remaining in "secondarySubcategories".
4. Identify 2 to 4 observable physical objects/materials in the scene (e.g. "fractured bitumen", "concrete curb", "scattered plastic bags").
5. Assess physical scale ("MINOR", "MODERATE", "SEVERE", or null).
6. Note whether immediate physical hazard is present (e.g. exposed live wire, open manhole cavity).

Respond ONLY with a JSON object matching this schema:
{
  "defectDetected": boolean,
  "primarySubcategory": string,
  "confidence": number between 0.0 and 1.0,
  "alternativeCandidates": [
    { "subcategoryId": string, "confidence": number }
  ],
  "secondarySubcategories": string[],
  "visualHazardDetected": boolean,
  "surfaceMaterial": string,
  "detectedObjects": string[],
  "estimatedPhysicalScale": "MINOR" | "MODERATE" | "SEVERE" | null,
  "rawObservations": string
}`;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 7500);

        try {
          const response = await client.chat.completions.create({
            model: 'qwen/qwen3.8-27b',
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: neutralPrompt },
                  { type: 'image_url', image_url: { url: optimizedBase64 } }
                ]
              }
            ],
            temperature: 0.1,
            response_format: { type: 'json_object' }
          }, { signal: controller.signal });

          const rawText = response.choices[0]?.message?.content;
          if (rawText) {
            const parsed = JSON.parse(rawText);

            defectDetected = Boolean(parsed.defectDetected);
            visualHazardIdentified = Boolean(parsed.visualHazardDetected);

            // Strict validation against canonical taxonomy
            if (isValidSubcategory(parsed.primarySubcategory)) {
              primarySubcategory = parsed.primarySubcategory;
            } else {
              primarySubcategory = 'UNKN-GENR';
            }

            rawModelConfidence = (typeof parsed.confidence === 'number' && parsed.confidence >= 0 && parsed.confidence <= 1)
              ? parsed.confidence
              : null;

            if (Array.isArray(parsed.alternativeCandidates)) {
              candidateSubcategories = parsed.alternativeCandidates
                .filter(c => c && isValidSubcategory(c.subcategoryId))
                .map(c => ({
                  subcategoryId: c.subcategoryId,
                  confidence: typeof c.confidence === 'number' ? c.confidence : 0.5
                }));
            }

            if (Array.isArray(parsed.secondarySubcategories)) {
              secondarySubcategories = parsed.secondarySubcategories.filter(s => isValidSubcategory(s));
            }

            cloudVLM = {
              primaryDefectObserved: parsed.primarySubcategory || null,
              detectedObjects: Array.isArray(parsed.detectedObjects) ? parsed.detectedObjects : [],
              visualHazardIdentified,
              surfaceMaterial: parsed.surfaceMaterial || null,
              estimatedPhysicalScale: ['MINOR', 'MODERATE', 'SEVERE'].includes(parsed.estimatedPhysicalScale)
                ? parsed.estimatedPhysicalScale
                : null,
              rawObservations: parsed.rawObservations || null
            };
          }
        } finally {
          clearTimeout(timeout);
        }
      } catch (cloudErr) {
        cloudVLMError = cloudErr.message;
        console.warn('[VisualExtractor] Cloud VLM call warning:', cloudErr.message);
      }
    }

    // 3. Fallback to Local Screening if Cloud VLM was unavailable or failed
    // Task boundary guard: MobileNetV3 is strictly a four-class model:
    // ['pothole', 'non_pothole', 'garbage', 'non_garbage'].
    // It does NOT support any other civic issue categories.
    if (!cloudVLM && localClassifier) {
      rawModelConfidence = localClassifier.rawLogitScore;

      if (localClassifier.predictedClass === 'pothole' && localClassifier.defectDetected) {
        defectDetected = true;
        primarySubcategory = 'ROAD-POTH';
        candidateSubcategories = [{ subcategoryId: 'ROAD-POTH', confidence: localClassifier.rawLogitScore || 0.75 }];
      } else if (localClassifier.predictedClass === 'garbage' && localClassifier.defectDetected) {
        defectDetected = true;
        primarySubcategory = 'SANI-GARB';
        candidateSubcategories = [{ subcategoryId: 'SANI-GARB', confidence: localClassifier.rawLogitScore || 0.75 }];
      } else if (localClassifier.predictedClass === 'non_pothole' || localClassifier.predictedClass === 'non_garbage') {
        // Negative screen on 4-class domain:
        // non_pothole or non_garbage does NOT prove absence of other civic defects (e.g. electrical, drainage, water supply).
        // The local model is out-of-vocabulary for all other civic categories.
        // Set visually unassessed (null) to preserve semantic distinction from affirmative absence (false).
        defectDetected = null;
        primarySubcategory = 'UNKN-GENR';
        candidateSubcategories = [];
      } else {
        defectDetected = null;
        primarySubcategory = 'UNKN-GENR';
        candidateSubcategories = [];
      }
    }

    const hasInferenceResult = Boolean(cloudVLM || localClassifier);
    const overallStatus = hasInferenceResult ? 'COMPLETED' : 'INSUFFICIENT_EVIDENCE';

    return {
      status: overallStatus,
      provenance: {
        extractorName: cloudVLM ? 'Groq_Qwen_Vision_27B' : (localClassifier ? 'Local_MobileNetV3' : 'VisualExtractor_Unavailable'),
        extractorVersion: '2.0.0',
        executionStatus: hasInferenceResult ? 'COMPLETED' : 'FAILED',
        executionDurationMs: Date.now() - startTime,
        cloudVLMAttempted: Boolean(client),
        cloudVLMError,
        fallbackToLocalUsed: Boolean(!cloudVLM && localClassifier),
        errorMessage: !hasInferenceResult ? (cloudVLMError || 'Both cloud VLM and local vision classifier unavailable') : null
      },
      imageQuality,
      localClassifier,
      cloudVLM,
      primarySubcategory,
      candidateSubcategories,
      secondarySubcategories,
      rawModelConfidence,
      calibratedProbability: null, // Strictly null: subjective VLM confidence is NOT a calibrated probability
      defectDetected,
      visualHazardIdentified
    };
  }
}

export const visualExtractor = new VisualExtractor();
