"""Generates one illustration with a local ComfyUI server (Flux dev fp8).

Usage: python crazygames/tools/comfy_art.py <out.png> <width> <height> <seed> "<prompt>" [server]
The server must load flux1-dev-fp8.safetensors, t5xxl_fp8_e4m3fn.safetensors,
clip_l.safetensors and ae.safetensors. server defaults to http://127.0.0.1:8190.
"""
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

STEPS = 28
GUIDANCE = 3.5


def workflow(prompt: str, width: int, height: int, seed: int) -> dict:
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux1-dev-fp8.safetensors", "weight_dtype": "fp8_e4m3fn"}},
        "2": {"class_type": "DualCLIPLoader", "inputs": {
            "clip_name1": "t5xxl_fp8_e4m3fn.safetensors", "clip_name2": "clip_l.safetensors", "type": "flux"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "ae.safetensors"}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "5": {"class_type": "FluxGuidance", "inputs": {"conditioning": ["4", 0], "guidance": GUIDANCE}},
        "6": {"class_type": "EmptySD3LatentImage", "inputs": {"width": width, "height": height, "batch_size": 1}},
        "7": {"class_type": "KSampler", "inputs": {
            "model": ["1", 0], "positive": ["5", 0], "negative": ["5", 0], "latent_image": ["6", 0],
            "seed": seed, "steps": STEPS, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["3", 0]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": "checkmate-climb"}},
    }


def call(server: str, path: str, body: dict | None = None) -> dict:
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(server + path, data=data, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as res:
        return json.loads(res.read())


def main() -> None:
    out, width, height, seed, prompt = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
    server = sys.argv[6] if len(sys.argv) > 6 else "http://127.0.0.1:8190"
    prompt_id = call(server, "/prompt", {"prompt": workflow(prompt, width, height, seed)})["prompt_id"]
    deadline = time.time() + 900
    while time.time() < deadline:
        history = call(server, f"/history/{prompt_id}")
        if prompt_id in history:
            entry = history[prompt_id]
            if entry.get("status", {}).get("status_str") == "error":
                raise SystemExit(json.dumps(entry["status"], indent=1)[:2000])
            image = entry["outputs"]["9"]["images"][0]
            query = urllib.parse.urlencode({"filename": image["filename"], "subfolder": image["subfolder"], "type": image["type"]})
            with urllib.request.urlopen(f"{server}/view?{query}", timeout=60) as res:
                Path(out).parent.mkdir(parents=True, exist_ok=True)
                Path(out).write_bytes(res.read())
            print(out)
            return
        time.sleep(3)
    raise SystemExit("timed out")


if __name__ == "__main__":
    main()
