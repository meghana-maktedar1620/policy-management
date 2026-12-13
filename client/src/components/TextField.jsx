import { Field } from 'formik';
import { FieldError } from './ui';

/**
 * @param {{ name: string, label: string, as?: string, type?: string, placeholder?: string }} props
 */
export function TextField({ name, label, as, type = 'text', placeholder }) {
  return (
    <Field name={name}>
      {({ field, meta }) => (
        <label>
          {label}
          {as === 'textarea' ? (
            <textarea {...field} rows={3} placeholder={placeholder} />
          ) : (
            <input {...field} type={type} placeholder={placeholder} />
          )}
          <FieldError text={meta.touched ? meta.error : ''} />
        </label>
      )}
    </Field>
  );
}
