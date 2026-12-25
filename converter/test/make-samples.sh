#!/bin/sh
# Makes phone-style test files (HEIC, sideways, HDR, damaged…) in /samples, for check.mjs. How to run it: ../README.md.
# Each is the same picture: red on top, blue on the left, a white and a grey box. So check.mjs can tell if it's upright.
set -e
cd /samples
command -v heif-enc >/dev/null || { apt-get update && apt-get install -y --no-install-recommends libheif-examples libheif-plugin-x265 libimage-exiftool-perl; }
f() { ffmpeg -v error -y "$@"; }
chart() { echo "color=c=0x406040:s=$1:r=30:d=$2,drawbox=0:0:iw:ih/8:red:fill,drawbox=0:ih/8:iw/8:ih:blue:fill,drawbox=iw*0.3:ih*0.4:iw*0.2:ih*0.2:white:fill,drawbox=iw*0.6:ih*0.4:iw*0.2:ih*0.2:0x808080:fill"; }

# Photos: stored sideways with a "turn me" note and a location, as phones do; iPhone wide colour; 48 megapixels; small.
f -f lavfi -i "$(chart 3024x4032 1)" -frames:v 1 up.png
f -i up.png -vf transpose=2 -q:v 2 -pix_fmt yuvj420p turned.jpg
exiftool -q -overwrite_original -Orientation#=6 -GPSLatitude=30.2849 -GPSLatitudeRef=N -GPSLongitude=97.7341 -GPSLongitudeRef=W -Make=Apple turned.jpg
heif-enc -q 80 turned.jpg -o turned.heic >/dev/null
vips icc_transform up.png "p3.jpg[Q=95]" p3 --embedded --input-profile srgb
heif-enc -q 90 p3.jpg -o wide-colour.heic >/dev/null
f -f lavfi -i "$(chart 8064x6048 1)" -frames:v 1 big.png
heif-enc -q 70 big.png -o 48-megapixels.heic >/dev/null
f -f lavfi -i "$(chart 500x400 1)" -frames:v 1 small.png

# Clips: 4K HDR held upright with a location; sideways; upright without sound.
f -f lavfi -i "$(chart 2160x3840 6)" -f lavfi -i "sine=440:d=6" \
  -vf "transpose=2,format=gbrp,zscale=t=linear:npl=203:pin=bt709:tin=iec61966-2-1:min=gbr:p=bt2020,format=gbrpf32le,zscale=t=arib-std-b67:m=bt2020nc:r=tv:npl=203,format=yuv420p10le" \
  -c:v libx265 -preset ultrafast -x265-params "log-level=error:colorprim=bt2020:transfer=arib-std-b67:colormatrix=bt2020nc" -tag:v hvc1 \
  -color_primaries bt2020 -color_trc arib-std-b67 -colorspace bt2020nc -c:a aac -ac 2 -shortest t.mov
f -display_rotation -90 -i t.mov -c copy -movflags use_metadata_tags -metadata com.apple.quicktime.location.ISO6709="+30.2849-097.7341+150/" hdr-upright.mov
f -f lavfi -i "$(chart 1920x1080 8)" -f lavfi -i "sine=300:d=8" -c:v libx265 -preset ultrafast -x265-params log-level=error -tag:v hvc1 -c:a aac sideways.mov
f -f lavfi -i "$(chart 1080x1920 5)" -c:v libx264 -preset ultrafast -pix_fmt yuv420p silent-upright.mp4

# These must be refused.
head -c 60000 sideways.mov >bad-cut.mov
head -c 9000 turned.jpg >bad-cut.jpg
echo "not a photo, just some text" >bad-text.jpg
printf '#EXTM3U\n#EXTINF:1,\nfile:///etc/passwd\n' >bad-playlist.mov
rm -f t.mov up.png p3.jpg big.png
