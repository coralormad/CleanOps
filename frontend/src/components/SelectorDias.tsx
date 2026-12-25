const ETIQUETAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const NOMBRES = ['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado', 'Domingo']

interface Props {
  seleccionados: number[]
  onChange: (dias: number[]) => void
}

// Selector multiple de dias de la semana (1 = lunes ... 7 = domingo)
export default function SelectorDias({ seleccionados, onChange }: Props) {
  const alternar = (dia: number) => {
    onChange(
      seleccionados.includes(dia)
        ? seleccionados.filter((d) => d !== dia)
        : [...seleccionados, dia].sort((a, b) => a - b),
    )
  }

  return (
    <div className="flex gap-1.5" role="group" aria-label="Dias de la semana">
      {ETIQUETAS.map((etiqueta, i) => {
        const dia = i + 1
        const activo = seleccionados.includes(dia)
        return (
          <button
            key={dia}
            type="button"
            onClick={() => alternar(dia)}
            aria-pressed={activo}
            aria-label={NOMBRES[i]}
            className={
              'flex-1 h-10 rounded-lg text-sm font-medium border transition-colors ' +
              (activo ? 'bg-primary text-white border-primary' : 'bg-white text-ink border-black/10 hover:bg-black/[0.03]')
            }
          >
            {etiqueta}
          </button>
        )
      })}
    </div>
  )
}
