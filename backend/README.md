# EdgeMed backend
    python -m venv .venv && .\.venv\Scripts\Activate.ps1
    python -m pip install -r requirements.txt
    python -m pytest -q
    uvicorn main:app --reload      # then open http://127.0.0.1:8000/docs

## Checkpoint setup

The API smoke test used Python 3.12, torch 2.9.1, torchvision 0.24.1 and
MONAI 1.6.2. With torch 2.16.0, MONAI 1.6.2 failed to import. For a fresh
environment, install the tested versions with
`python -m pip install -r requirements.txt torch==2.9.1 torchvision==0.24.1 monai==1.6.2`.

Run `git lfs pull` for the Swin weights. Copy or link the following files
before starting the API, keeping any trained weights you already configured.
Paths are relative to the repository root.

| Example source tested | Local destination |
| --- | --- |
| mammography/checkpoints/best_model.pt | backend/checkpoints/mammography.pt |
| ultrasound/models/best_model_v3.pth | backend/checkpoints/ultrasound.pth |
| mri/outputs/checkpoints/best_model.pth | backend/checkpoints/mri.pth |
| histopathology/checkpoints/swin_t_baseline_best.pth | backend/checkpoints/histopathology.pth |

Check readiness with `GET /models/status`.

## Class activation maps

`POST /predict` returns the winning class and confidence plus a base64 PNG
in `heatmap`. The PNG contains the scan, so handle it as sensitive image data.
When the positive map is flat or invalid, the API returns a null heatmap and
sets `explanation_available` to false.

The classifier weights for the winning class combine the last spatial
features before global average pooling. The overlay displays positive
contributions scaled to each image's peak. The models resize the full frame.
If preprocessing changes to crop, pad or rotate, update the overlay alignment.
These coarse maps can highlight background and cannot confirm disease,
establish healthy tissue or delineate lesions.
