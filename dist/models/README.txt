Background removal runs locally in a Web Worker; images are not uploaded.
Runtime: onnxruntime-web 1.17.3 (MIT), vendored from its npm distribution.
Model: U2NETP, Apache-2.0, https://github.com/xuebinqin/U-2-Net
Model binary: https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx
Verified MD5: 8e83ca70e441ab06c318d82300c84806
Preprocessing: resize 320x320; normalize by max pixel, mean [0.485,0.456,0.406], std [0.229,0.224,0.225]; normalize first output to alpha.
Reference: https://github.com/danielgatis/rembg/blob/main/rembg/sessions/u2netp.py
