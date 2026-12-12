//! A C-ABI wrapper round naga: one call turns a Vulkan-style GLSL stage into WGSL.
//! JS: p = alloc(n); write UTF-8 source at p; ok = translate(p, n, stage /* 0 vert, 1 frag, 2 compute */);
//! then read result_len() bytes at result_ptr() — WGSL when ok == 1, the error when ok == 0.
use naga::back::wgsl;
use naga::front::glsl;
use naga::valid::{Capabilities, ValidationFlags, Validator};
use naga::ShaderStage;

static mut RESULT: Vec<u8> = Vec::new();

#[no_mangle]
pub extern "C" fn alloc(n: usize) -> *mut u8 {
    let mut v = Vec::<u8>::with_capacity(n);
    let p = v.as_mut_ptr();
    std::mem::forget(v);
    p
}

#[no_mangle]
pub unsafe extern "C" fn dealloc(p: *mut u8, n: usize) {
    drop(Vec::from_raw_parts(p, 0, n));
}

#[no_mangle]
pub extern "C" fn result_ptr() -> *const u8 {
    unsafe { (*std::ptr::addr_of!(RESULT)).as_ptr() }
}

#[no_mangle]
pub extern "C" fn result_len() -> usize {
    unsafe { (*std::ptr::addr_of!(RESULT)).len() }
}

fn run(src: &str, stage: ShaderStage) -> Result<String, String> {
    let mut front = glsl::Frontend::default();
    let module = front
        .parse(&glsl::Options::from(stage), src)
        .map_err(|e| e.emit_to_string(src))?;
    let info = Validator::new(ValidationFlags::all(), Capabilities::all())
        .validate(&module)
        .map_err(|e| e.emit_to_string(src))?;
    wgsl::write_string(&module, &info, wgsl::WriterFlags::empty()).map_err(|e| e.to_string())
}

#[no_mangle]
pub unsafe extern "C" fn translate(p: *const u8, n: usize, stage: u32) -> u32 {
    let src = std::str::from_utf8(std::slice::from_raw_parts(p, n)).unwrap_or("");
    let st = match stage { 0 => ShaderStage::Vertex, 1 => ShaderStage::Fragment, _ => ShaderStage::Compute };
    let (ok, out) = match run(src, st) { Ok(s) => (1, s), Err(e) => (0, e) };
    *std::ptr::addr_of_mut!(RESULT) = out.into_bytes();
    ok
}
