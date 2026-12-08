from pathlib import Path
from PIL import Image

folder = Path("public/images/menu")

converted = 0
failed = 0

for file in folder.iterdir():
    if file.is_file() and file.suffix.lower() in (".jfif", ".jpeg", ".jpg"):
        output = file.with_suffix(".jpg")

        # Avoid converting a JPG into itself
        if file.resolve() == output.resolve():
            continue

        try:
            with Image.open(file) as img:
                img.convert("RGB").save(
                    output,
                    "JPEG",
                    quality=90,
                    optimize=True
                )

            print(f"Converted: {file.name} -> {output.name}")
            converted += 1

        except Exception as error:
            print(f"FAILED: {file.name}: {error}")
            failed += 1

print("\nConversion finished!")
print(f"Converted: {converted}")
print(f"Failed: {failed}")
