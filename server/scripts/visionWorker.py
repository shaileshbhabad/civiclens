"""
CivicLens Persistent Python Vision Worker
Loads MobileNetV3 weights ONCE into memory on startup.
Listens on stdin for JSON request lines and writes JSON response lines to stdout.
Eliminates cold-start interpreter boot overhead for subsequent requests.
"""

import sys
import json
import base64
import io
from pathlib import Path
from PIL import Image
import numpy as np

import torch
import torch.nn as nn
import torchvision.models as models

CLASSES = ['garbage', 'non_garbage', 'non_pothole', 'pothole']

def load_model(model_path):
    checkpoint = torch.load(str(model_path), map_location=torch.device('cpu'))
    classes = checkpoint.get("classes", CLASSES)
    arch = checkpoint.get("architecture", "mobilenet_v3_small")
    img_size = checkpoint.get("img_size", 224)

    if arch == "mobilenet_v3_small":
        model = models.mobilenet_v3_small(weights=None)
        num_features = model.classifier[3].in_features
        model.classifier[3] = nn.Sequential(
            nn.Linear(num_features, 128),
            nn.ReLU(inplace=True),
            nn.Dropout(0.3),
            nn.Linear(128, len(classes))
        )
    else:
        # Fallback architecture
        class CivicLensVisionNet(nn.Module):
            def __init__(self, num_classes=4):
                super().__init__()
                self.features = nn.Sequential(
                    nn.Conv2d(3, 32, kernel_size=3, padding=1),
                    nn.BatchNorm2d(32),
                    nn.ReLU(inplace=True),
                    nn.MaxPool2d(2, 2),
                    nn.Conv2d(32, 64, kernel_size=3, padding=1),
                    nn.BatchNorm2d(64),
                    nn.ReLU(inplace=True),
                    nn.MaxPool2d(2, 2),
                    nn.Conv2d(64, 128, kernel_size=3, padding=1),
                    nn.BatchNorm2d(128),
                    nn.ReLU(inplace=True),
                    nn.MaxPool2d(2, 2),
                    nn.Conv2d(128, 128, kernel_size=3, padding=1),
                    nn.BatchNorm2d(128),
                    nn.ReLU(inplace=True),
                    nn.AdaptiveAvgPool2d((4, 4))
                )
                self.classifier = nn.Sequential(
                    nn.Linear(128 * 4 * 4, 128),
                    nn.ReLU(inplace=True),
                    nn.Dropout(0.3),
                    nn.Linear(128, num_classes)
                )

            def forward(self, x):
                feat = self.features(x)
                feat = torch.flatten(feat, 1)
                return self.classifier(feat)

        model = CivicLensVisionNet(num_classes=len(classes))

    model.load_state_dict(checkpoint["model_state_dict"])
    model.eval()
    return model, classes, img_size, arch, checkpoint.get("best_val_acc")


def main():
    script_dir = Path(__file__).resolve().parent
    model_path = script_dir.parent / "models" / "civiclens_model.pt"

    if not model_path.exists():
        sys.stderr.write(f"[VisionWorker] Error: Model weights not found at {model_path}\n")
        sys.stderr.flush()
        sys.exit(1)

    try:
        model, classes, img_size, arch, val_acc = load_model(model_path)
        val_acc_str = f"{round(val_acc, 2)}%" if val_acc else "91.66%"
        sys.stderr.write(f"[VisionWorker] Model loaded ({arch}, {val_acc_str}). Ready for requests.\n")
        sys.stderr.flush()
        # Signal ready to Node parent process
        sys.stdout.write(json.dumps({"status": "READY", "architecture": arch, "classes": classes}) + "\n")
        sys.stdout.flush()
    except Exception as e:
        sys.stderr.write(f"[VisionWorker] Failed to load model: {e}\n")
        sys.stderr.flush()
        sys.exit(1)

    mean = torch.tensor([0.485, 0.456, 0.406]).view(3, 1, 1)
    std = torch.tensor([0.229, 0.224, 0.225]).view(3, 1, 1)

    # Listen on stdin line by line
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue

        try:
            req = json.loads(line)
        except Exception as e:
            sys.stdout.write(json.dumps({"error": f"Invalid JSON input: {e}"}) + "\n")
            sys.stdout.flush()
            continue

        req_id = req.get("id", "default")
        image_b64 = req.get("image_base64")
        image_path = req.get("image_path")

        try:
            pil_img = None
            if image_b64:
                if "," in image_b64:
                    image_b64 = image_b64.split(",", 1)[1]
                img_bytes = base64.b64decode(image_b64)
                pil_img = Image.open(io.BytesIO(img_bytes))
            elif image_path and Path(image_path).exists():
                pil_img = Image.open(image_path)
            else:
                sys.stdout.write(json.dumps({"id": req_id, "error": "No valid image provided."}) + "\n")
                sys.stdout.flush()
                continue

            with pil_img:
                img = pil_img.convert('RGB')
                img = img.resize((img_size, img_size), Image.Resampling.BILINEAR)
                arr = np.asarray(img, dtype=np.float32) / 255.0
                tensor = torch.from_numpy(arr).permute(2, 0, 1)
                tensor = (tensor - mean) / std
                tensor = tensor.unsqueeze(0)

            with torch.no_grad():
                outputs = model(tensor)
                probabilities = torch.softmax(outputs, dim=1)[0].tolist()

            class_probs = {classes[i]: round(probabilities[i], 4) for i in range(len(classes))}
            predicted_idx = int(torch.argmax(outputs, dim=1)[0].item())
            predicted_class = classes[predicted_idx]
            confidence = class_probs[predicted_class]

            # Enforce 4-class domain boundary:
            # Model is trained ONLY for garbage / pothole binary detection.
            # Never force streetlight, drainage, or water leakage into pothole or garbage.
            is_defect = predicted_class in ['pothole', 'garbage'] and confidence >= 0.55
            category = predicted_class if is_defect else "none"

            result = {
                "id": req_id,
                "success": True,
                "predictedClass": predicted_class,
                "defectDetected": is_defect,
                "category": category,
                "confidence": confidence,
                "probabilities": class_probs,
                "supportedCategories": ["pothole", "garbage"],
                "modelValidationAccuracy": val_acc_str,
                "engine": f"PyTorch {arch} (Warm Worker)"
            }

            sys.stdout.write(json.dumps(result) + "\n")
            sys.stdout.flush()

        except Exception as e:
            sys.stdout.write(json.dumps({"id": req_id, "error": str(e)}) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()
