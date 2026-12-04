"""Generate a print-ready QR code PNG for MB Solar Discover 2026 (RE-NXT Vijayawada)."""
import argparse
from pathlib import Path

import qrcode
from qrcode.constants import ERROR_CORRECT_H
from PIL import Image, ImageDraw


def generate_qr(url: str, output_path: Path) -> Path:
    qr = qrcode.QRCode(
        version=2,
        error_correction=ERROR_CORRECT_H,
        box_size=14,
        border=4,
    )
    qr.add_data(url)
    qr.make(fit=True)

    qr_img = qr.make_image(fill_color="#071324", back_color="#FFFFFF").get_image().convert("RGB")
    w, h = qr_img.size

    # Add a clean deep-emerald branded footer bar for exhibition print standees
    banner_height = 96
    canvas = Image.new("RGB", (w, h + banner_height), "#064E3B")
    canvas.paste(qr_img, (0, 0))

    draw = ImageDraw.Draw(canvas)
    draw.rectangle([(0, h), (w, h + 6)], fill="#F59E0B")
    draw.text(
        (w // 2, h + 32),
        "MB SOLAR HUB  |  SCAN TO DISCOVER",
        fill="#FFFFFF",
        anchor="mm",
    )
    draw.text(
        (w // 2, h + 64),
        "RE-NXT Solar Expo 2026 • Vijayawada",
        fill="#FDE047",
        anchor="mm",
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output_path, format="PNG")
    return output_path


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate QR code for MB Solar Discover 2026")
    parser.add_argument(
        "--url",
        default="https://mb-solar-discover.vercel.app/?utm_source=renxt_expo&utm_medium=qr&utm_campaign=solar_discover",
        help="Public deployed frontend URL",
    )
    parser.add_argument(
        "--out",
        default="d:/expo/assets/mb_solar_discover_qr.png",
        help="Output PNG path",
    )
    args = parser.parse_args()
    saved = generate_qr(args.url, Path(args.out))
    print(f"QR code saved to {saved}")
