import React, { useId } from 'react';
import { OpenRouterModel } from '../types';
import { Field, fieldClass } from './ui';

interface ModelFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  models: OpenRouterModel[];
  /** Model used when the field is left blank. */
  fallback?: string;
}

const price = (value: number | null) => (value === null ? 'varies' : `$${value}`);

export const ModelField: React.FC<ModelFieldProps> = ({
  label,
  value,
  onChange,
  models,
  fallback,
}) => {
  const listId = useId();
  const id = value.trim() || fallback || '';
  const model = models.find((m) => m.id === id);
  let help = 'Type to search every model on OpenRouter.';
  if (model) {
    help = `${model.name}: ${price(model.input_price)} in, ${price(
      model.output_price
    )} out per million tokens, ${Math.round(
      (model.context_length ?? 0) / 1000
    )}K context.`;
    if (!model.supported_parameters.includes('tools')) {
      help += ' This model cannot use tools.';
    }
  } else if (id && models.length > 0) {
    help = `"${id}" is not in OpenRouter's current model list.`;
  }

  return (
    <Field label={label} help={help}>
      <input
        type="text"
        list={listId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={fallback ? `Default: ${fallback}` : 'provider/model'}
        className={fieldClass}
      />
      <datalist id={listId}>
        {models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </datalist>
    </Field>
  );
};
