// PowerPoint-Datei (.pptx) ohne Bibliothek: schlichte Folien mit Titel und Aufzählung, als ZIP ohne Kompression.

// ---------- ZIP (nur speichern) ----------
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (d) => { let c = 0xffffffff; for (const b of d) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(dateien) {
  const enc = new TextEncoder(), teile = [], zentral = [];
  let pos = 0;
  for (const [name, text] of dateien) {
    const n = enc.encode(name), d = enc.encode(text), crc = crc32(d);
    const kopf = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x800, 2], [14, crc, 4], [18, d.length, 4], [22, d.length, 4], [26, n.length, 2]]
      .forEach(([o, v, l]) => (l === 4 ? kopf.setUint32(o, v, true) : kopf.setUint16(o, v, true)));
    const z = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x800, 2], [16, crc, 4], [20, d.length, 4], [24, d.length, 4], [28, n.length, 2], [42, pos, 4]]
      .forEach(([o, v, l]) => (l === 4 ? z.setUint32(o, v, true) : z.setUint16(o, v, true)));
    teile.push(new Uint8Array(kopf.buffer), n, d);
    zentral.push(new Uint8Array(z.buffer), n);
    pos += 30 + n.length + d.length;
  }
  const groesse = zentral.reduce((s, t) => s + t.length, 0), ende = new DataView(new ArrayBuffer(22));
  [[0, 0x06054b50, 4], [8, dateien.length, 2], [10, dateien.length, 2], [12, groesse, 4], [16, pos, 4]]
    .forEach(([o, v, l]) => (l === 4 ? ende.setUint32(o, v, true) : ende.setUint16(o, v, true)));
  const alles = [...teile, ...zentral, new Uint8Array(ende.buffer)], aus = new Uint8Array(alles.reduce((s, t) => s + t.length, 0));
  let o = 0;
  for (const t of alles) { aus.set(t, o); o += t.length; }
  return aus;
}

// ---------- PowerPoint-Teile ----------
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
const CT = 'application/vnd.openxmlformats-officedocument.';
const rels = (liste) => `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${liste.map(([id, typ, ziel]) => `<Relationship Id="${id}" Type="${REL}${typ}" Target="${ziel}"/>`).join('')}</Relationships>`;
const GRUPPE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
const farben = (n, hex) => `<a:${n}><a:srgbClr val="${hex}"/></a:${n}>`;
const THEME = `${XML}<a:theme ${NS} name="LaSi"><a:themeElements><a:clrScheme name="LaSi">${farben('dk1', '1D2420')}${farben('lt1', 'FFFFFF')}${farben('dk2', '2F4F62')}${farben('lt2', 'F4F5F2')}${farben('accent1', '2F7D4A')}${farben('accent2', 'B3382C')}${farben('accent3', 'FFC400')}${farben('accent4', '2F4F62')}${farben('accent5', '5B6660')}${farben('accent6', '7FB2CC')}${farben('hlink', '2F4F62')}${farben('folHlink', '5B6660')}</a:clrScheme>
<a:fontScheme name="LaSi"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>
<a:fmtScheme name="LaSi"><a:fillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${'<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>'.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
const MASTER = `${XML}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${GRUPPE}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`;
const LAYOUT = `${XML}<p:sldLayout ${NS} type="blank"><p:cSld name="Leer"><p:spTree>${GRUPPE}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;

const kasten = (id, name, [x, y, b, h], absaetze) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${b}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>${absaetze}</p:txBody></p:sp>`;
const text = (t, sz, b = false) => `<a:r><a:rPr lang="de-DE" sz="${sz}"${b ? ' b="1"' : ''}><a:solidFill><a:schemeClr val="tx1"/></a:solidFill></a:rPr><a:t>${esc(t)}</a:t></a:r>`;
function folieXml({ titel, punkte }, fuss) {
  const liste = punkte.map((p) => `<a:p><a:pPr marL="342900" indent="-342900"><a:spcBef><a:spcPts val="1200"/></a:spcBef><a:buFont typeface="Arial"/><a:buChar char="•"/></a:pPr>${text(p, 2400)}</a:p>`).join('') || '<a:p><a:endParaRPr lang="de-DE"/></a:p>';
  return `${XML}<p:sld ${NS}><p:cSld><p:spTree>${GRUPPE}
${kasten(2, 'Titel', [609600, 457200, 10972800, 1143000], `<a:p>${text(titel, 4000, true)}</a:p>`)}
${kasten(3, 'Inhalt', [609600, 1752600, 10972800, 4267200], liste)}
${kasten(4, 'Fuss', [609600, 6172200, 10972800, 457200], `<a:p><a:pPr algn="r"/>${text(fuss, 1200)}</a:p>`)}
</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
}

/** Präsentation als .pptx-Bytes. folien: [{ titel, punkte: [] }] */
export function pptx(folien, fuss = 'LaSi 3D · Ladungssicherung') {
  const n = folien.length;
  const nummern = folien.map((_, i) => i + 1);
  return zip([
    ['[Content_Types].xml', `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="${CT}presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${CT}presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${CT}presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="${CT}theme+xml"/>${nummern.map((i) => `<Override PartName="/ppt/slides/slide${i}.xml" ContentType="${CT}presentationml.slide+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', rels([['rId1', 'officeDocument', 'ppt/presentation.xml']])],
    ['ppt/presentation.xml', `${XML}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${nummern.map((i) => `<p:sldId id="${255 + i}" r:id="rId${i + 2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`],
    ['ppt/_rels/presentation.xml.rels', rels([['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ['rId2', 'theme', 'theme/theme1.xml'], ...nummern.map((i) => [`rId${i + 2}`, 'slide', `slides/slide${i}.xml`])])],
    ['ppt/slideMasters/slideMaster1.xml', MASTER],
    ['ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']])],
    ['ppt/slideLayouts/slideLayout1.xml', LAYOUT],
    ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']])],
    ['ppt/theme/theme1.xml', THEME],
    ...folien.flatMap((f, i) => [
      [`ppt/slides/slide${i + 1}.xml`, folieXml(f, `${fuss} · ${i + 1}/${n}`)],
      [`ppt/slides/_rels/slide${i + 1}.xml.rels`, rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml']])],
    ]),
  ]);
}
