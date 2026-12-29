"""Pixcale Plus - Real-ESRGAN x4plus + GFPGAN face enhance on ZeroGPU."""
import spaces, gradio as gr, numpy as np, torch, urllib.request, os
from PIL import Image
from basicsr.archs.rrdbnet_arch import RRDBNet
from realesrgan import RealESRGANer
from gfpgan import GFPGANer

def download(url, path):
    if not os.path.exists(path):
        urllib.request.urlretrieve(url, path)
    return path

PLUS = download("https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth", "plus.pth")
FACE = download("https://github.com/TencentARC/GFPGAN/releases/download/v1.3.0/GFPGANv1.4.pth", "gfpgan.pth")

@spaces.GPU(duration=120)
def upscale(image, scale, face_enhance):
    net = RRDBNet(num_in_ch=3, num_out_ch=3, num_feat=64, num_block=23, num_grow_ch=32, scale=4)
    up = RealESRGANer(scale=4, model_path=PLUS, model=net, tile=256, half=True)
    out, _ = up.enhance(np.array(image)[:, :, ::-1], outscale=int(scale))
    if face_enhance:
        gf = GFPGANer(model_path=FACE, upscale=1, arch="clean", channel_multiplier=2)
        _, _, out = gf.enhance(out, has_aligned=False, only_center_face=False, paste_back=True)
    return Image.fromarray(out[:, :, ::-1])

demo = gr.Interface(
    fn=upscale,
    inputs=[gr.Image(type="pil", label="Foto"),
            gr.Radio([2, 4], value=2, label="Ingrandimento"),
            gr.Checkbox(label="Migliora i volti")],
    outputs=gr.Image(type="pil", label="Risultato"),
    title="Pixcale Plus",
    description="Real-ESRGAN x4plus: dettagli nitidi, texture reali.",
    api_name="upscale",
)
demo.launch()
