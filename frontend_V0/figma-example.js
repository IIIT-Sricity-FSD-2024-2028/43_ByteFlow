const figmaApi = require('./figma-api.js');

figmaApi.setAccessToken('figd_04JqSxTci2ahICx5ElsGPoJHHgjYV4k7-tUz0eFZ');

async function example() {
  const fileKey = 'i27CfOFaJJATCMsm7p9YjL';
  
  const file = await figmaApi.getFile(fileKey);
  console.log('File:', file);

  const components = await figmaApi.getFileComponents(fileKey);
  console.log('Components:', components);

  const styles = await figmaApi.getFileStyles(fileKey);
  console.log('Styles:', styles);
}

example().catch(console.error);
