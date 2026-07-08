
import fs from 'fs';
import path from 'path';

const version = 'v1.0.1';
const baseDir = path.join('data', 'sql', version);

function getAllSqlFiles(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach((file) => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat && stat.isDirectory()) {
      results = results.concat(getAllSqlFiles(filePath));
    } else if (file.endsWith('.sql')) {
      results.push(filePath);
    }
  });
  return results;
}

function validateFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8').trim();
  if (!content) {
    console.error(`Empty file: ${filePath}`);
    return false;
  }
  
  // Simple check: must contain valid SQL statements
  if (!/CREATE\s+(TABLE|INDEX)|INSERT\s+INTO|SET\s+|COMMIT/i.test(content)) {
    console.error(`Invalid content in ${filePath}`);
    return false;
  }
  
  // Remove trailing comments to find the last SQL statement
  // Remove single-line comments at the end (-- comment)
  content = content.replace(/--[^\n]*$/gm, '').trim();
  // Remove multi-line comments at the end (/* comment */)
  content = content.replace(/\/\*[\s\S]*?\*\/\s*$/g, '').trim();
  
  // Ensure the last SQL statement ends with a semicolon
  if (!content.endsWith(';')) {
    console.error(`Missing semicolon in ${filePath} (last statement must end with ;)`);
    return false;
  }
  
  return true;
}

function validateSqlOutput() {
  console.log('Validating generated SQL files...');
  const sqlFiles = getAllSqlFiles(baseDir);
  let allGood = true;
  sqlFiles.forEach((file) => {
    const ok = validateFile(file);
    if (!ok) allGood = false;
  });
  if (allGood) {
    console.log('All SQL files are valid.');
  } else {
    console.error('Some SQL files failed validation.');
    process.exit(1);
  }
}

validateSqlOutput();
