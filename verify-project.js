const fs = require('fs');
const path = require('path');

console.log('\n========================================');
console.log('项目文件验证');
console.log('========================================\n');

const requiredFiles = [
  'package.json',
  'tsconfig.json',
  'next.config.js',
  'tailwind.config.ts',
  'postcss.config.js',
  '.env.local',
  'app/layout.tsx',
  'app/page.tsx',
  'app/globals.css',
  'app/api/convert/route.ts',
  'app/api/health/route.ts',
  'components/Header.tsx',
  'components/FileUpload.tsx',
  'components/MarkdownPreview.tsx',
  'components/ConversionHistory.tsx',
  'components/ui/button.tsx',
  'components/ui/card.tsx',
  'components/ui/tabs.tsx',
  'components/ui/textarea.tsx',
  'components/ui/progress.tsx',
  'lib/siliconflow.ts',
  'lib/file-processor.ts',
  'lib/utils.ts',
  'types/index.ts',
  'README.md',
];

let allExist = true;

requiredFiles.forEach(file => {
  const filePath = path.join(__dirname, file);
  const exists = fs.existsSync(filePath);
  const status = exists ? '✓' : '✗';
  console.log(`${status} ${file}`);

  if (!exists) {
    allExist = false;
  }
});

console.log('\n========================================');
if (allExist) {
  console.log('✓ 所有必需文件都存在！');
  console.log('\n下一步：');
  console.log('  1. npm install');
  console.log('  2. npm run dev');
  console.log('  3. 打开 http://localhost:3000');
} else {
  console.log('✗ 部分文件缺失，请检查！');
}
console.log('========================================\n');

process.exit(allExist ? 0 : 1);
