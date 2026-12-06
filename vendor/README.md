# Dépendances embarquées

`three.lab.js` : three.js r187 (licence MIT, voir `three.LICENSE`), réduit aux seules classes utilisées par `src/lab3d.js` et minifié. Il est chargé uniquement à l'entrée dans le labo.

Pour le régénérer après avoir utilisé une nouvelle classe `T.Xxx` dans `src/lab3d.js` :

```sh
npm i three@0.187.0 esbuild
L=$(grep -o "T\.[A-Z][A-Za-z0-9]*" src/lab3d.js | sort -u | sed 's/T\.//' | grep -v RoomEnvironment | paste -sd, -)
printf "export { $L } from 'three';\nexport { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';\n" > /tmp/entry.js
npx esbuild /tmp/entry.js --bundle --format=esm --minify --legal-comments=eof --outfile=vendor/three.lab.js
```
