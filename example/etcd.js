const { Etcd3 } = require('etcd3');
const client = new Etcd3();

client.watch()
  .key('a')
  .create()
  .then(watcher => {
    watcher
      .on('disconnected', () => console.log('disconnected...'))
      .on('connected', () => console.log('successfully reconnected!'))
      .on('put', res => console.log('foo got set to:', res.value.toString()));
  });