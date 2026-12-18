window.__ModuleLoader__.load({
  id: '@local/dsh-global-instruction',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const BRIDGE = '/api/dsh-global-instruction/state'

    const styles = {
      wrap: { display: 'flex', flexDirection: 'column', gap: 12, padding: '4px 0 24px' },
      hint: { margin: 0, color: 'var(--dsw-alias-text-secondary, #6b7280)', fontSize: 13, lineHeight: 1.55 },
      bar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
      label: { display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-text-primary, #111827)' },
      toggle: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 12px 6px 8px',
        borderRadius: 999,
        border: '1px solid var(--dsw-alias-border-subtle, #d7dbe3)',
        background: 'var(--dsw-alias-bg-elevated, #fff)',
        color: 'var(--dsw-alias-text-primary, #111827)',
        fontSize: 12,
        fontWeight: 600,
        cursor: 'pointer',
      },
      track: {
        width: 30,
        height: 18,
        borderRadius: 999,
        padding: 2,
        boxSizing: 'border-box',
        display: 'inline-flex',
        alignItems: 'center',
        transition: 'background 120ms ease',
      },
      knob: {
        width: 14,
        height: 14,
        borderRadius: '50%',
        background: '#fff',
        boxShadow: '0 1px 2px rgba(0,0,0,.25)',
        transition: 'transform 120ms ease',
      },
      area: {
        width: '100%',
        boxSizing: 'border-box',
        minHeight: '42vh',
        resize: 'vertical',
        padding: '12px 14px',
        borderRadius: 10,
        border: '1px solid var(--dsw-alias-border-subtle, #d7dbe3)',
        background: 'var(--dsw-alias-bg-elevated, #fff)',
        color: 'var(--dsw-alias-text-primary, #111827)',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: 13,
        lineHeight: 1.6,
        outline: 'none',
      },
      row: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 },
      count: { marginLeft: 'auto', color: 'var(--dsw-alias-text-secondary, #6b7280)', fontSize: 12 },
      dot: { width: 7, height: 7, borderRadius: '50%', display: 'inline-block', flex: '0 0 auto' },
      summary: { display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-subtle, #d7dbe3)', fontSize: 13, color: 'var(--dsw-alias-text-primary, #111827)' },
    }

    function statusOf(status) {
      if (status === 'loading') return { text: 'Memuat…', color: 'var(--dsw-alias-text-secondary, #6b7280)' }
      if (status === 'saving') return { text: 'Menyimpan…', color: '#b45309' }
      if (status === 'error') return { text: 'Gagal menyimpan — periksa koneksi lalu coba lagi', color: '#b91c1c' }
      return { text: 'Tersimpan otomatis', color: '#15803d' }
    }

    function useInstruction() {
      const [text, setText] = React.useState('')
      const [enabled, setEnabled] = React.useState(true)
      const [status, setStatus] = React.useState('loading')
      const timer = React.useRef(null)

      React.useEffect(() => {
        let alive = true
        fetch(BRIDGE, { method: 'GET', credentials: 'same-origin', headers: { accept: 'application/json' } })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (!alive) return
            if (data && data.ok && typeof data.instruction === 'string') {
              setText(data.instruction)
              setEnabled(data.enabled !== false)
              setStatus('saved')
            } else setStatus('error')
          })
          .catch(() => {
            if (alive) setStatus('error')
          })
        return () => {
          alive = false
          if (timer.current) clearTimeout(timer.current)
        }
      }, [])

      function save(patch) {
        setStatus('saving')
        fetch(BRIDGE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(patch),
          credentials: 'same-origin',
        })
          .then((res) => (res.ok ? setStatus('saved') : setStatus('error')))
          .catch(() => setStatus('error'))
      }

      function onChange(event) {
        const value = event.target.value
        setText(value)
        setStatus('saving')
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(() => save({ instruction: value }), 400)
      }

      function toggle() {
        const next = !enabled
        setEnabled(next)
        save({ enabled: next })
      }

      return { text, enabled, status, onChange, toggle }
    }

    function GlobalInstruction({ view }) {
      const { text, enabled, status, onChange, toggle } = useInstruction()
      const badge = statusOf(status)

      if (view === 'summary') {
        return h(
          'div',
          { style: styles.summary },
          h('span', { style: { ...styles.dot, background: enabled && text.trim() !== '' ? '#22c55e' : '#9ca3af' } }),
          h(
            'span',
            null,
            'Instruksi global: ',
            h('strong', null, enabled ? (text.trim() === '' ? 'Aktif (kosong)' : 'Aktif') : 'Nonaktif'),
            ` · ${Number(text.length).toLocaleString('id-ID')} karakter`,
          ),
        )
      }

      return h(
        'div',
        { style: styles.wrap },
        h(
          'div',
          { style: styles.bar },
          h(
            'span',
            { style: styles.label },
            'Instruksi global',
            h(
              'button',
              {
                type: 'button',
                role: 'switch',
                'aria-checked': enabled,
                'aria-label': 'Aktifkan instruksi global',
                style: styles.toggle,
                onClick: toggle,
              },
              h(
                'span',
                { style: { ...styles.track, background: enabled ? '#22c55e' : '#9ca3af' } },
                h('span', { style: { ...styles.knob, transform: enabled ? 'translateX(12px)' : 'translateX(0)' } }),
              ),
              enabled ? 'Aktif' : 'Nonaktif',
            ),
          ),
        ),
        h(
          'p',
          { style: styles.hint },
          'Berlaku untuk seluruh profil (semua sesi dan workspace non-Strict), disisipkan di atas semua instruksi lain, dan tanpa batas karakter. ',
          'Perubahan berlaku real-time pada langkah model berikutnya. ',
          h('strong', null, 'Strict Mode dilewati total'),
          ' — sesi preset Strict tidak menerima instruksi ini.',
        ),
        h('textarea', {
          style: styles.area,
          value: text,
          onChange,
          spellCheck: false,
          placeholder: 'Tulis instruksi global untuk seluruh sesi non-Strict…',
          'aria-label': 'Instruksi global',
        }),
        h(
          'div',
          { style: styles.row, role: 'status', 'aria-live': 'polite' },
          h('span', { style: { ...styles.dot, background: badge.color } }),
          h('span', { style: { color: badge.color } }, badge.text),
          h('span', { style: styles.count }, `${Number(text.length).toLocaleString('id-ID')} karakter`),
        ),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        if (window.__dshGlobalInstructionSection) return
        window.__dshGlobalInstructionSection = true
        ctx.slots.inject('plugins.bundle.config', () =>
          ctx.slots.register(
            { name: 'plugins.bundle.config', key: '@local/dsh-global-instruction' },
            (slotProps) => h(GlobalInstruction, { view: slotProps && slotProps.view === 'summary' ? 'summary' : 'page' }),
          ),
        )
      },
    }
  },
})
