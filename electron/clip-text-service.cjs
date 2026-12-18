const {fork} = require('node:child_process');
const path = require('node:path');

class ClipTextService {
  constructor(cache) {
    this.cache = cache;
  }

  start() {
    if (this.child) return;
    // ONNX Runtime's native bindings cannot safely run inference from two
    // V8 isolates in one process. Keep text inference out of the analysis process.
    const child = fork(path.join(__dirname,'ai-worker.mjs'),[this.cache],{
      env:{...process.env,ELECTRON_RUN_AS_NODE:'1'},
      stdio:['ignore','ignore','ignore','ipc'],
      windowsHide:true
    });
    this.child = child;
    child.on('message', message => {
      if (this.child !== child || !this.pending) return;
      const pending = this.pending;
      this.pending = null;
      if (message.type === 'error') pending.reject(Error(message.error));
      else pending.resolve(message.result);
    });
    child.on('error', error => {if (this.child === child) this.stop(error);});
    child.on('exit', code => {
      if (this.child === child) this.stop(Error(`Локальный процесс CLIP остановился (${code}). Повторите поиск.`));
    });
  }

  encodeText(query) {
    if (typeof query !== 'string' || !query.trim() || query.length > 300) {
      return Promise.reject(Error('Введите текст запроса длиной до 300 символов'));
    }
    if (this.pending) return Promise.reject(Error('Поиск по смыслу уже выполняется'));
    this.start();
    const child = this.child;
    return new Promise((resolve,reject) => {
      this.pending = {resolve,reject};
      child.send({type:'encodeText',query:query.trim()},error => {
        if (error && this.child === child) this.stop(error);
      });
    });
  }

  stop(error = Error('Поиск по смыслу остановлен')) {
    const child = this.child;
    this.child = null;
    child?.kill();
    this.pending?.reject(error);
    this.pending = null;
  }
}

module.exports = {ClipTextService};
