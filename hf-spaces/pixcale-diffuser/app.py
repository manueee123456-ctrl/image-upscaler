"""Pixcale Diffuser - SDXL-Turbo img2img texture restoration on ZeroGPU."""
import spaces, gradio as gr, torch
from PIL import Image
from diffusers import AutoPipelineForImage2Image

pipe = None

@spaces.GPU(duration=180)
def upscale(image, scale, strength):
    global pipe
    if pipe is None:
        pipe = AutoPipelineForImage2Image.from_pretrained(
            "stabilityai/sdxl-turbo", torch_dtype=torch.float16, variant="fp16").to("cuda")
    big = image.resize((image.width * int(scale), image.height * int(scale)), Image.LANCZOS)
    return pipe(
        prompt="sharp detailed photo, realistic texture, natural skin and fur",
        image=big, strength=float(strength), num_inference_steps=4, guidance_scale=0.0,
    ).images[0]

demo = gr.Interface(
    fn=upscale,
    inputs=[gr.Image(type="pil", label="Foto"),
            gr.Radio([1, 2], value=2, label="Ingrandimento"),
            gr.Slider(0.15, 0.6, value=0.35, label="Forza ricostruzione")],
    outputs=gr.Image(type="pil", label="Risultato"),
    title="Pixcale Diffuser",
    description="Ricostruisce texture realistiche su foto rovinate o sfocate.",
    api_name="upscale",
)
demo.launch()
