const path = require('path');
const fs = require('fs');
const solc = require('solc');

// Paths
const currentPath = __dirname;
const buildPath = path.resolve(__dirname, 'build');

// Remove existing build folder
if (fs.existsSync(buildPath)) {
  fs.rmSync(buildPath, { recursive: true });
}

// Create build folder
fs.mkdirSync(buildPath);

// Read contract files from current directory
const tokenContract = fs.readFileSync(
  path.resolve(currentPath, 'TokenizedDepositToken.sol'),
  'utf8'
);

const factoryContract = fs.readFileSync(
  path.resolve(currentPath, 'TokenizedDepositFactory.sol'),
  'utf8'
);

// Prepare input for Solidity compiler
const input = {
  language: 'Solidity',
  sources: {
    'TokenizedDepositToken.sol': {
      content: tokenContract,
    },
    'TokenizedDepositFactory.sol': {
      content: factoryContract,
    },
  },
  settings: {
    outputSelection: {
      '*': {
        '*': ['abi', 'evm.bytecode', 'evm.bytecode.object'],
      },
    },
    optimizer: {
      enabled: true,
      runs: 200,
    },
    evmVersion: 'paris', // Use Paris instead of Shanghai to avoid PUSH0 opcode
  },
};

// Function to find imports (OpenZeppelin contracts)
function findImports(importPath) {
  try {
    // Try to resolve from node_modules
    const nodePath = path.resolve(__dirname, 'node_modules', importPath);
    if (fs.existsSync(nodePath)) {
      return {
        contents: fs.readFileSync(nodePath, 'utf8'),
      };
    }

    // Try to resolve from current directory
    const localPath = path.resolve(__dirname, importPath);
    if (fs.existsSync(localPath)) {
      return {
        contents: fs.readFileSync(localPath, 'utf8'),
      };
    }

    return { error: 'File not found: ' + importPath };
  } catch (error) {
    return { error: 'Error importing file: ' + error.message };
  }
}

// Compile contracts
console.log('Compiling contracts...');
const output = JSON.parse(
  solc.compile(JSON.stringify(input), { import: findImports })
);

// Check for errors
if (output.errors) {
  output.errors.forEach((error) => {
    if (error.severity === 'error') {
      console.error('❌ Error:', error.formattedMessage);
    } else {
      console.warn('⚠️  Warning:', error.formattedMessage);
    }
  });

  // Exit if there are compilation errors
  const hasErrors = output.errors.some((error) => error.severity === 'error');
  if (hasErrors) {
    console.error('\n❌ Compilation failed!');
    process.exit(1);
  }
}

// Write compiled contracts to build folder
let compiledCount = 0;

for (let contractFile in output.contracts) {
  for (let contractName in output.contracts[contractFile]) {
    const contract = output.contracts[contractFile][contractName];
    
    const contractData = {
      abi: contract.abi,
      bytecode: contract.evm.bytecode.object,
    };

    const outputPath = path.resolve(buildPath, `${contractName}.json`);
    fs.writeFileSync(outputPath, JSON.stringify(contractData, null, 2));
    
    console.log(`✅ ${contractName} compiled successfully`);
    compiledCount++;
  }
}

console.log(`\n🎉 Successfully compiled ${compiledCount} contract(s)!`);
console.log(`📁 Build artifacts saved to: ${buildPath}`);