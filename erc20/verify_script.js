const fs = require('fs');
const path = require('path');

console.log('\n🔍 Verifying Project Setup...\n');

const checks = [
    {
        name: 'compile.js exists',
        check: () => fs.existsSync('compile.js'),
        fix: 'Create compile.js in the project root'
    },
    {
        name: 'TokenizedDepositToken.sol exists',
        check: () => fs.existsSync('TokenizedDepositToken.sol'),
        fix: 'Create TokenizedDepositToken.sol in the project root'
    },
    {
        name: 'TokenizedDepositFactory.sol exists',
        check: () => fs.existsSync('TokenizedDepositFactory.sol'),
        fix: 'Create TokenizedDepositFactory.sol in the project root'
    },
    {
        name: 'node_modules exists',
        check: () => fs.existsSync('node_modules'),
        fix: 'Run: npm install'
    },
    {
        name: 'package.json exists',
        check: () => fs.existsSync('package.json'),
        fix: 'Create package.json in the project root'
    },
    {
        name: 'OpenZeppelin installed',
        check: () => fs.existsSync('node_modules/@openzeppelin'),
        fix: 'Run: npm install'
    },
    {
        name: 'solc installed',
        check: () => {
            try {
                require('solc');
                return true;
            } catch {
                return false;
            }
        },
        fix: 'Run: npm install'
    }
];

let allPassed = true;

checks.forEach(({ name, check, fix }) => {
    const passed = check();
    const status = passed ? '✅' : '❌';
    console.log(`${status} ${name}`);
    if (!passed) {
        console.log(`   Fix: ${fix}`);
        allPassed = false;
    }
});

console.log();

if (allPassed) {
    console.log('✅ All checks passed! Ready to compile.\n');
    console.log('Run: node compile.js\n');
} else {
    console.log('❌ Please fix the issues above before continuing.\n');
    process.exit(1);
}

// Show current directory structure
console.log('📁 Current Directory Structure:');
const files = fs.readdirSync('.');
files.forEach(file => {
    const stats = fs.statSync(file);
    if (stats.isFile() && (file.endsWith('.sol') || file.endsWith('.js') || file === 'package.json')) {
        console.log(`   ${file}`);
    }
});
console.log();