const fs = require('fs');
const path = require('path');

function walk(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    if (file === 'node_modules' || file === '.git') continue;
    const stat = fs.statSync(path.join(dir, file));
    if (stat.isDirectory()) {
      fileList = walk(path.join(dir, file), fileList);
    } else if (file.endsWith('.ts') || file.endsWith('.tsx') || file.endsWith('.js')) {
      fileList.push(path.join(dir, file));
    }
  }
  return fileList;
}

const allFiles = walk(process.cwd());

let foundIssue = false;

allFiles.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  // Simple regex to match import '...' or import { ... } from '...'
  const importRegex = /from\s+['"]([^'"]+)['"]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    let importPath = match[1];
    if (importPath.startsWith('.') || importPath.startsWith('..')) {
      // Resolve path
      const resolvedDir = path.resolve(path.dirname(file), importPath);
      // We need to check if the exact cased name exists
      // On Windows, fs.existsSync returns true even if case doesn't match
      // To strictly check, we read the parent directory and find the exact file name
      try {
        const basename = path.basename(resolvedDir);
        const dirname = path.dirname(resolvedDir);
        
        if (fs.existsSync(resolvedDir)) {
          // Check if it's a file with extension or directory
          // If it's a directory, we check if dirname matches
          // Since it's tricky, let's just do a simple readdirSync on the parent of the resolved path
          // Wait, the importPath could be './components/Bottle' where the file is 'Bottle.tsx'
          // Let's just check if ANY file in the parent dir matches case-insensitively but NOT case-sensitively
          const parentDir = path.dirname(resolvedDir);
          const nameToMatch = path.basename(resolvedDir).toLowerCase();
          
          if (fs.existsSync(parentDir)) {
            const children = fs.readdirSync(parentDir);
            const exactMatch = children.find(c => c === path.basename(resolvedDir) || c.startsWith(path.basename(resolvedDir) + '.'));
            const lowerMatch = children.find(c => c.toLowerCase() === nameToMatch || c.toLowerCase().startsWith(nameToMatch + '.'));
            
            if (lowerMatch && !exactMatch) {
              console.log(`CASE MISMATCH in ${file}: imports '${importPath}', found '${lowerMatch}' instead.`);
              foundIssue = true;
            }
          }
        }
      } catch (e) {
        // ignore
      }
    }
  }
});

if (!foundIssue) console.log("No case mismatches found in relative imports.");
