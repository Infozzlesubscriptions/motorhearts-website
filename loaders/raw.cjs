// Keep the editor's downloadable WordPress plugin bundled as text.
module.exports = function rawLoader(source) {
  return `export default ${JSON.stringify(source)};`;
};
