use resvg::{tiny_skia, usvg};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Rendered {
    bytes: Vec<u8>,
    raw_pixels: Vec<u8>,
    width: u32,
    height: u32,
}

#[wasm_bindgen]
impl Rendered {
    pub fn get_width(&self) -> u32 {
        self.width
    }

    pub fn get_height(&self) -> u32 {
        self.height
    }

    /// Moves the png out instead of copying it, so it can be taken only once.
    pub fn get_bytes(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.bytes)
    }

    /// Moves the raw straight (non-premultiplied) RGBA out instead of copying it, the same pixels as the png.
    /// Can be taken only once.
    pub fn get_raw_pixels(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.raw_pixels)
    }
}

#[wasm_bindgen]
#[allow(clippy::too_many_arguments)]
pub fn render(
    svg: &[u8],
    fit_mode: u8,
    fit_value: f32,
    background: Option<String>,
    dpi: f32,
    shape_rendering: u8,
    image_rendering: u8,
    crop_left: i32,
    crop_top: i32,
    crop_right: Option<i32>,
    crop_bottom: Option<i32>,
    compression: u8,
) -> Result<Rendered, JsError> {
    let opts = Options {
        fit_mode,
        fit_value,
        background,
        dpi,
        shape_rendering,
        image_rendering,
        crop: (crop_left, crop_top, crop_right, crop_bottom),
        compression,
    };
    render_svg(svg, &opts).map_err(|e| JsError::new(&e))
}

pub struct Options {
    pub fit_mode: u8,
    pub fit_value: f32,
    pub background: Option<String>,
    pub dpi: f32,
    pub shape_rendering: u8,
    pub image_rendering: u8,
    pub crop: (i32, i32, Option<i32>, Option<i32>),
    pub compression: u8,
}

impl Default for Options {
    fn default() -> Self {
        Self {
            fit_mode: 0,
            fit_value: 0.0,
            background: None,
            dpi: 96.0,
            shape_rendering: 2,
            image_rendering: 0,
            crop: (0, 0, None, None),
            compression: 1,
        }
    }
}

pub fn render_svg(svg: &[u8], o: &Options) -> Result<Rendered, String> {
    let compression = match o.compression {
        0 => png::Compression::Fast,
        1 => png::Compression::Default,
        2 => png::Compression::Best,
        n => return Err(format!("Invalid compression value: {n}. Use 0, 1 or 2.")),
    };
    let usvg_opts = usvg::Options {
        dpi: o.dpi,
        shape_rendering: match o.shape_rendering {
            0 => usvg::ShapeRendering::OptimizeSpeed,
            1 => usvg::ShapeRendering::CrispEdges,
            2 => usvg::ShapeRendering::GeometricPrecision,
            n => return Err(format!("Invalid shapeRendering value: {n}. Use 0, 1 or 2.")),
        },
        image_rendering: match o.image_rendering {
            0 => usvg::ImageRendering::OptimizeQuality,
            1 => usvg::ImageRendering::OptimizeSpeed,
            n => return Err(format!("Invalid imageRendering value: {n}. Use 0 or 1.")),
        },
        ..usvg::Options::default()
    };
    let background = match &o.background {
        Some(c) => Some(c.parse::<svgtypes::Color>().map_err(|e| e.to_string())?),
        None => None,
    };
    let tree = usvg::Tree::from_data(svg, &usvg_opts).map_err(|e| e.to_string())?;

    let size = tree.size();
    let scale = match o.fit_mode {
        0 => 1.0,
        1 => o.fit_value / size.width(),
        2 => o.fit_value / size.height(),
        3 => o.fit_value,
        n => return Err(format!("Invalid fitTo mode: {n}")),
    };
    let w = (size.width() * scale).round().max(0.0) as u32;
    let h = (size.height() * scale).round().max(0.0) as u32;
    if w == 0 || h == 0 {
        return Err("Target size is zero (wrong width or height)".into());
    }
    let mut pixmap = tiny_skia::Pixmap::new(w, h).ok_or("Image is too large")?;
    if let Some(c) = background {
        pixmap.fill(tiny_skia::Color::from_rgba8(
            c.red, c.green, c.blue, c.alpha,
        ));
    }
    let transform =
        tiny_skia::Transform::from_scale(w as f32 / size.width(), h as f32 / size.height());
    resvg::render(&tree, transform, &mut pixmap.as_mut());
    drop(tree);

    let (l, t, r, b) = o.crop;
    let (r, b) = (r.unwrap_or(w as i32), b.unwrap_or(h as i32));
    // Cropping copies the pixmap, so it is skipped if the crop is the whole image
    if (l, t, r, b) != (0, 0, w as i32, h as i32) {
        if let Some(cropped) =
            tiny_skia::IntRect::from_ltrb(l, t, r, b).and_then(|rect| pixmap.clone_rect(rect))
        {
            pixmap = cropped;
        }
    }

    let (width, height) = (pixmap.width(), pixmap.height());
    let mut rgba = pixmap.take();
    demultiply(&mut rgba);
    let bytes = encode(width, height, &rgba, compression)?;
    Ok(Rendered {
        bytes,
        raw_pixels: rgba,
        width,
        height,
    })
}

/// Converts tiny-skia's premultiplied alpha to the straight alpha PNG uses, in place.
fn demultiply(rgba: &mut [u8]) {
    for px in rgba.as_chunks_mut::<4>().0 {
        let a = px[3] as u32;
        if a != 0 && a != 255 {
            for c in &mut px[..3] {
                *c = ((*c as u32 * 255 + a / 2) / a) as u8;
            }
        }
    }
}

fn encode(w: u32, h: u32, rgba: &[u8], compression: png::Compression) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    let mut enc = png::Encoder::new(&mut out, w, h);
    enc.set_color(png::ColorType::Rgba);
    enc.set_depth(png::BitDepth::Eight);
    enc.set_compression(compression);
    enc.set_filter(png::FilterType::Up);
    let mut writer = enc.write_header().map_err(|e| e.to_string())?;
    writer.write_image_data(rgba).map_err(|e| e.to_string())?;
    writer.finish().map_err(|e| e.to_string())?;
    Ok(out)
}
