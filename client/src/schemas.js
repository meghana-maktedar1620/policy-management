import * as yup from 'yup';

const MESSAGE_MAX_LENGTH = 1000;
const USERNAME_MAX_LENGTH = 80;
const FILE_LIMIT_BYTES = 20 * 1024 * 1024;

export const uploadSchema = yup.object({
  file: yup
    .mixed()
    .required('Choose a spreadsheet')
    .test('empty', 'The file is empty', (file) => !file || file.size > 0)
    .test('type', 'File must be an xlsx, xls, or csv', (file) => {
      if (!file || !file.name) return false;
      const name = file.name.toLowerCase();
      return name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv');
    })
    .test('size', 'File must be 20MB or smaller', (file) => {
      if (!file) return false;
      return file.size <= FILE_LIMIT_BYTES;
    }),
});

export const searchSchema = yup.object({
  username: yup
    .string()
    .trim()
    .required('Username is required')
    .max(USERNAME_MAX_LENGTH, `Username must be ${USERNAME_MAX_LENGTH} characters or fewer`),
});

export const scheduleSchema = yup.object({
  message: yup
    .string()
    .trim()
    .required('Message is required')
    .max(MESSAGE_MAX_LENGTH, `Message must be ${MESSAGE_MAX_LENGTH} characters or fewer`),
  day: yup
    .string()
    .required('Choose a date')
    .matches(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid date'),
  time: yup
    .string()
    .required('Choose a time')
    .matches(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a valid time'),
});
