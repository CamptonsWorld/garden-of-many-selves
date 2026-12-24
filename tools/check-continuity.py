import pathlib,re,sys
r=pathlib.Path(sys.argv[1])
idx=(r/'index.html').read_text()
m=(r/'map.html').read_text()
j=(r/'ui/journey.js').read_text()
a=(r/'atlas.html').read_text()
aj=(r/'atlas-sheet.js').read_text()
g=(r/'ui/garden-ui.js').read_text()
checks={
"threshold purpose":'<p class="lede">Walk through the Garden to connect with the wisdom of Many Selves as you remember and reclaim your Soul.</p>' in idx,
"direct first visit":'story.known?"map.html?from=door":"#story"' not in idx,
"short automatic existing-voice welcome":'WELCOME=[' in g and 'sessionStorage.getItem(WKEY)' in g and all(t in g for t in ["I'm Lumina, and I keep the lanterns lit.", "This is a place to rest, to reflect, and to play.", "Choose your path at the arch, and come in."]) and all((r/'ui/voice'/f'{k}.mp3').exists() for k in ['48dc7cbc','54cb358a','a7caf5fc']),
"map is aerial and zoomable":'function flatWorld()' in j and 'await world.intro(3400)' in j and 'const auto3D=!$(' in j,
"scroll frame and original popup":'id="garden-scroll-frame"' in m and 'id="garden-map-lift"' in m and 'showMapLift' in j,
"legend and Atlas compass":'id="legend-title"' in m and 'Personal Atlas</a>' in m,
"mist progress and 13 locations":'const isMist=id=>id!=="self"&&!visited.has(id)' in j and ' / 13' in j,
"Atlas expanded book":'id="at-tiles"' in a and 'id="atlas-shortcuts"' in a and 'id="toc"' in a,
"no duplicate reflection write":'id="first-line"' not in a and 'localStorage.setItem("atlas-reflection-pool-v1"' not in aj,
"keep import/export":'id="keep-save"' in a and 'id="keep-open"' in a,
"static layer policy":'const skip=true;' in (r/'ui/layers.js').read_text() if (r/'ui/layers.js').exists() else False,
"coherent theme":(r/'ui/garden-continuity.css').exists() and 'garden-continuity.css' in m and 'garden-continuity.css' in a,
}
for k,v in checks.items():print(('PASS' if v else 'FAIL'),k)
sys.exit(0 if all(checks.values()) else 1)
