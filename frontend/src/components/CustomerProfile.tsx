import { DEMO_PERSONAS, type Persona } from "../types";

interface Props {
  onSelectPersona: (message: string) => void;
  disabled: boolean;
}

export default function CustomerProfile({ onSelectPersona, disabled }: Props) {
  return (
    <div className="space-y-3">
      <h2 className="text-sm font-bold text-im-dark">데모 시나리오</h2>
      <div className="grid gap-2">
        {DEMO_PERSONAS.map((persona: Persona) => (
          <button
            key={persona.name}
            disabled={disabled}
            onClick={() => onSelectPersona(persona.message)}
            className="text-left p-3 rounded-lg border border-gray-200 hover:border-im-secondary hover:bg-im-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg">{persona.emoji}</span>
              <span className="text-sm font-semibold text-gray-900">
                {persona.name}
              </span>
            </div>
            <p className="text-xs text-gray-500">{persona.description}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
