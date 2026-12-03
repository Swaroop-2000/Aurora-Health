const fs = require('fs');

const dateHelper = `export const getLocalDateString = (d = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return \`\${year}-\${month}-\${day}\`;
};
`;

function replaceTimezones(filePath) {
  let code = fs.readFileSync(filePath, 'utf8');
  
  if (filePath.includes('GlobalContext.tsx')) {
      code = code.replace('export type HabitStatus', dateHelper + '\nexport type HabitStatus');
  } else {
      code = code.replace(/import \{([^}]+)\} from '\.\.\/context\/GlobalContext';/, "import {$1, getLocalDateString} from '../context/GlobalContext';");
  }

  code = code.replace(/new Date\(\)\.toISOString\(\)\.split\('T'\)\[0\]/g, "getLocalDateString()");
  code = code.replace(/([a-zA-Z0-9_]+)\.toISOString\(\)\.split\('T'\)\[0\]/g, "getLocalDateString($1)");

  fs.writeFileSync(filePath, code);
}

replaceTimezones('context/GlobalContext.tsx');
replaceTimezones('app/reports.tsx');
replaceTimezones('app/sleep.tsx');

console.log('Timezone fix applied!');
