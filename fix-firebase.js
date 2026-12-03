const fs = require('fs');
const path = require('path');

const packagesToFix = [
  '@firebase/component',
  '@firebase/app',
  '@firebase/auth',
  '@firebase/firestore',
  '@firebase/util',
  '@firebase/database',
  '@firebase/app-check',
  '@firebase/storage',
  'firebase'
];

packagesToFix.forEach(pkg => {
  const pkgPath = path.join(__dirname, 'node_modules', pkg, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const data = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (data.exports) {
      delete data.exports;
      fs.writeFileSync(pkgPath, JSON.stringify(data, null, 2), 'utf8');
      console.log(`Fixed ${pkg}`);
    }
  }
});
