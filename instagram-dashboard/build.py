import json
m=open('src/markup.html').read()
out=m+"\n<script>\n"+open('src/helpers.js').read()+"</script>\n\n<script>\n"+open('src/loaders.js').read()+"</script>\n\n<script>\n"+open('src/draws.js').read()+"</script>\n"
open('index.html','w').write(out)
print(len(out))
