/* Not strict, so `arguments` and the parameters are one thing. */
function argumentsSloppy(p) {
  arguments[0] = 2;
  return p;
}
function plainSloppy(p) {
  p = 2;
  return arguments[0];
}
module.exports = { argumentsSloppy, plainSloppy };
