// Keep constructor calls, Date.now(), and explicit dates consistent in each VM.
module.exports = function controlledDate(now) {
  return class extends Date {
    constructor(...args) {
      super(...(args.length ? args : [now()]));
    }
    static now() { return now(); }
  };
};
