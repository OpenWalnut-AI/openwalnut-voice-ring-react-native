from pathlib import Path
import json
root=Path(__file__).resolve().parent.parent
s=root/'shared'
html=(s/'index.html').read_text().replace('/*SUITE*/',(s/'suite.js').read_text()).replace('/*LANGUAGE*/',(s/'language.js').read_text()).replace('/*APP*/',(s/'app.js').read_text())
for name,path in [('React Native','react-native/lab.js')]:
 p=root/'demos'/path
 p.parent.mkdir(exist_ok=True,parents=True)
 page=html.replace('const host=window.HOST;',f"const host='{name}'+(/Android/i.test(navigator.userAgent)?' · Android':' · iOS');")
 p.write_text('export default '+json.dumps(page,ensure_ascii=False)+';' if path.endswith('.js') else page)
