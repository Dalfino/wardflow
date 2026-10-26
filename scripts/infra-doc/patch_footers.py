#!/usr/bin/env python3
"""Patch WardFlow master docx footers for WPS compatibility.

1. Map each section's footerReference (in document order) to its footer part:
   - 1st footer-bearing section (front matter) -> PAGE \\* ROMAN
   - remaining footer-bearing sections (body)   -> PAGE \\* arabic
2. Patch bare `PAGE` instrText in those footer XML parts.
3. Remove empty <w:pgNumType/> emitted for the cover section.
"""
import re
import shutil
import sys
import zipfile

DOCX = sys.argv[1] if len(sys.argv) > 1 else \
    "/home/z/my-project/download/WardFlow-Engineering-Infrastructure-Master-Document.docx"

with zipfile.ZipFile(DOCX, "r") as z:
    names = z.namelist()
    doc_xml = z.read("word/document.xml").decode("utf-8")
    rels_xml = z.read("word/_rels/document.xml.rels").decode("utf-8")
    contents = {n: z.read(n) for n in names}

# rId -> footer target
rid_target = dict(re.findall(
    r'<Relationship[^>]*Id="([^"]+)"[^>]*Target="(footer\d+\.xml)"', rels_xml))
# also handle attribute order variation
for m in re.finditer(r'<Relationship\b[^>]*>', rels_xml):
    tag = m.group(0)
    rid = re.search(r'Id="([^"]+)"', tag)
    tgt = re.search(r'Target="(footer\d+\.xml)"', tag)
    if rid and tgt:
        rid_target[rid.group(1)] = tgt.group(1)

# footerReference rIds in document order
footer_rids = re.findall(r'<w:footerReference[^>]*r:id="([^"]+)"', doc_xml)
print("footerReference order:", footer_rids, "->", [rid_target.get(r) for r in footer_rids])

seen = []
for rid in footer_rids:
    target = rid_target.get(rid)
    if target and target not in seen:
        seen.append(target)

patch_plan = {}
if seen:
    patch_plan["word/" + seen[0]] = "ROMAN"      # front matter
    for t in seen[1:]:
        patch_plan["word/" + t] = "arabic"        # body

print("patch plan:", patch_plan)

for part, fmt in patch_plan.items():
    if part not in contents:
        print("WARN: missing", part)
        continue
    xml = contents[part].decode("utf-8")
    new_xml, n = re.subn(
        r'(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)',
        r'\g<1> PAGE \\* ' + fmt + r' \\* MERGEFORMAT \g<2>',
        xml)
    if n == 0:
        # docx-js may emit PAGE inside a fldSimple or split runs; try broader
        new_xml, n = re.subn(
            r'>\s*PAGE\s*<',
            '> PAGE \\* ' + fmt + ' \\* MERGEFORMAT <',
            xml)
    print(f"patched {part}: {n} field(s) -> {fmt}")
    contents[part] = new_xml.encode("utf-8")

# Remove empty pgNumType (cover section)
doc2, n = re.subn(r'<w:pgNumType/>', '', doc_xml)
print("removed empty pgNumType:", n)
contents["word/document.xml"] = doc2.encode("utf-8")

tmp = DOCX + ".tmp"
with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
    for n_ in names:
        z.writestr(n_, contents[n_])
shutil.move(tmp, DOCX)
print("OK", DOCX)
