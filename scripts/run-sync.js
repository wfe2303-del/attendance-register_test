const { runSync } = require('../src/services/syncService');

runSync('cli')
  .then((result) => {
    console.log('동기화 완료:', result);
    process.exit(0);
  })
  .catch((error) => {
    console.error('동기화 실패:', error.message);
    process.exit(1);
  });
