"""Writes src/data/layouts.json from the XKB data of the system it runs on (xkeyboard-config, MIT). Linux only; the result is committed."""
import ctypes as C, json, subprocess
x=C.CDLL('libxkbcommon.so.0'); P=C.c_void_p
x.xkb_context_new.restype=P; x.xkb_context_new.argtypes=[C.c_int]
class N(C.Structure): _fields_=[(k,C.c_char_p) for k in ('rules','model','layout','variant','options')]
x.xkb_keymap_new_from_names.restype=P; x.xkb_keymap_new_from_names.argtypes=[P,C.POINTER(N),C.c_int]
x.xkb_keymap_key_by_name.restype=C.c_uint32; x.xkb_keymap_key_by_name.argtypes=[P,C.c_char_p]
x.xkb_keymap_key_get_syms_by_level.argtypes=[P,C.c_uint32,C.c_uint32,C.c_uint32,C.POINTER(C.POINTER(C.c_uint32))]
x.xkb_keysym_to_utf32.restype=C.c_uint32; x.xkb_keysym_to_utf32.argtypes=[C.c_uint32]
x.xkb_keysym_get_name.argtypes=[C.c_uint32,C.c_char_p,C.c_size_t]
ctx=x.xkb_context_new(0)
DEAD={'dead_acute':'´','dead_grave':'`','dead_circumflex':'^','dead_tilde':'~','dead_diaeresis':'¨','dead_cedilla':'¸','dead_abovering':'°','dead_caron':'ˇ'}
ROWS=[['TLDE']+[f'AE{i:02}' for i in range(1,13)],[f'AD{i:02}' for i in range(1,13)]+['BKSL'],[f'AC{i:02}' for i in range(1,12)],['LSGT']+[f'AB{i:02}' for i in range(1,11)]]
def char(km,code,level,dead=DEAD):
    s=C.POINTER(C.c_uint32)()
    if not x.xkb_keymap_key_get_syms_by_level(km,code,0,level,C.byref(s)): return ''
    u=x.xkb_keysym_to_utf32(s[0])
    if u>32: return chr(u)
    b=C.create_string_buffer(64); x.xkb_keysym_get_name(s[0],b,64); return dead.get(b.value.decode(),'')
# What real keycaps print in the AltGr corner: punctuation and a few signs, not the letters, arrows and
# fractions that fill the rest of XKB's third level.
ALT = set('!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~¢£¤¥§°²³µ¦¬€₩₪₫₱₴₸₹₺₼₽฿')
def layout(name, variant=""):
    n=N(b"evdev",b"pc105",name.encode(),variant.encode(),b""); km=x.xkb_keymap_new_from_names(ctx,C.byref(n),0)
    if not km: return None
    # Only a right Alt that is AltGr (ISO_Level3_Shift) has anything to print.
    s=C.POINTER(C.c_uint32)()
    altgr=x.xkb_keymap_key_get_syms_by_level(km,x.xkb_keymap_key_by_name(km,b'RALT'),0,0,C.byref(s)) and s[0]==0xfe03
    out,alts={},{}
    for row in ROWS:
        for k in row:
            code=x.xkb_keymap_key_by_name(km,k.encode()); a,b=char(km,code,0),char(km,code,1)
            out[k]=b if a and b==a.upper() and a!=b else (a if a==b else f'{a} {b}'.strip())
            c=char(km,code,2,{'dead_tilde':'~'}) if altgr else ''
            alts[k]=c if c in ALT and c not in (a,b) else ''
    return out,alts

# Every layout and variant this system lists, with what its 48 printing keys show.
text = open('/usr/share/X11/xkb/rules/evdev.lst', encoding='utf-8').read()
part = lambda name: [l.strip() for l in text.split('! ' + name)[1].split('\n!')[0].strip().split('\n')]
KEYS = [k for row in ROWS for k in row]
out = []
def add(ident, label, got):
    if not got: return
    keys, alts = got
    if sum(1 for v in keys.values() if v) > 30:
        out.append([ident, label, [keys[k] for k in KEYS]] + ([[alts[k] for k in KEYS]] if any(alts.values()) else []))
for line in part('layout'):
    code, label = line.split(None, 1)
    if code not in ('custom', 'brai'):
        add(code, label, layout(code))
for line in part('variant'):
    variant, rest = line.split(None, 1)
    code, label = rest.split(': ', 1)
    if code not in ('custom', 'brai'):
        add(f'{code}({variant})', label, layout(code, variant))
json.dump(out, open(__file__.rsplit('/', 2)[0] + '/src/data/layouts.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len([1 for o in out if '(' not in o[0]]), 'layouts,', len(out), 'with variants')
