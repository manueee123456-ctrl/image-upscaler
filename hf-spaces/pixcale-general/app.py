"""Pixcale General - realesr-general-x4v3, fast, on ZeroGPU."""
import spaces, gradio as gr, numpy as np, urllib.request, os
from PIL import Image
from basicsr.archs.srvgg_arch import SRVGGNetCompact
from realesrgan import RealESRGANer

PATH = "general.pth"
if not os.path.exists(PATH):
    urllib.request.urlretrieve(
        "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-general-x4v3.pth", PATH)

@spaces.GPU(duration=60)
def upscale(image, scale):
    net = SRVGGNetCompact(num_in_ch=3, num_out_ch=3, num_feat=64, num_conv=32, upscale=4, act_type="prelu")
    up = RealESRGANer(scale=4, model_path=PATH, model=net, tile=256, half=True)
    out, _ = up.enhance(np.array(image)[:, :, ::-1], outscale=int(scale))
    return Image.fromarray(out[:, :, ::-1])

demo = gr.Interface(
    fn=upscale,
    inputs=[gr.Image(type="pil", label="Foto"), gr.Radio([2, 4], value=2, label="Ingrandimento")],
    outputs=gr.Image(type="pil", label="Risultato"),
    title="Pixcale General",
    description="Veloce e pulito, ottimo per disegni e foto già buone.",
    api_name="upscale",
)
demo.launch()
