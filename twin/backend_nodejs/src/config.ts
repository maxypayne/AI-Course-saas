import path from 'node:path';

const port = Number(process.env.PORT ?? 8000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT doit être un entier entre 1 et 65535.');
}
if (process.env.USE_S3 && !['true', 'false'].includes(process.env.USE_S3)) {
  throw new Error('USE_S3 doit valoir true ou false.');
}

export const config = {
  port,
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',').map(origin => origin.trim()).filter(Boolean),
  dataDir: path.resolve(process.env.DATA_DIR ?? '../data'),
  memoryDir: path.resolve(process.env.MEMORY_DIR ?? '.memory'),
  useS3: process.env.USE_S3 === 'true',
  s3Bucket: process.env.S3_BUCKET ?? '',
  awsRegion: process.env.AWS_REGION ?? 'eu-west-3',
  openaiModel: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
  openaiSecretArn: process.env.OPENAI_SECRET_ARN ?? '',
};

if (config.useS3 && !config.s3Bucket) {
  throw new Error('S3_BUCKET est obligatoire quand USE_S3=true.');
}
