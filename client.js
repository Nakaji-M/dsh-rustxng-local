// Browser half: adds a Configure page for the `rustxng-local` row so the
// RustXNG base URL can be changed from Plugins without editing profile files.
// It edits the row's volatile `baseUrl` Config field through the DSH form
// service; the Host provider reads the live value on every search.

window.__ModuleLoader__.load({
  id: 'dsh-rustxng-local',
  factory(require) {
    const React = require('react')
    const {
      SettingsForm,
      SettingsValueField,
      SettingsFormModel,
      settingsTextField,
    } = require('@deepseek-ai/dsh-client-ui-primitives/client')

    const NS = 'settings.rustxngLocal'
    const ROW_KEY = 'dsh-rustxng-local#rustxng-local'
    const CONFIG_NS = 'rustxng-local'

    const en = {
      title: 'Local RustXNG web search',
      description: 'Searches through the RustXNG server you run yourself.',
      baseUrl: 'Base URL',
      baseUrlHint: 'Address of your RustXNG server, for example http://127.0.0.1:29483.',
      overridden: 'Overridden',
      reset: 'Reset to default',
      readOnly: 'This deployment stores settings read-only.',
      unavailable: 'This plugin is not loaded, so it cannot be configured right now.',
      save: 'Save',
      saving: 'Saving…',
      saveFailed: 'The deployment did not accept these values; they were left for you to correct.',
      invalidUrl: 'Enter an http:// or https:// URL, or leave blank to use the default.',
    }

    const ja = {
      title: 'ローカル RustXNG 検索',
      description: '自分で動かしている RustXNG サーバーで検索します。',
      baseUrl: 'ベース URL',
      baseUrlHint: 'RustXNG サーバーのアドレス（例: http://127.0.0.1:29483）。',
      overridden: '上書き済み',
      reset: 'デフォルトに戻す',
      readOnly: 'このデプロイでは設定は読み取り専用で保存されます。',
      unavailable: 'このプラグインは読み込まれていないため、現在設定できません。',
      save: '保存',
      saving: '保存中…',
      saveFailed: 'デプロイがこれらの値を受け入れませんでした。修正用に残されています。',
      invalidUrl: 'http:// または https:// の URL を入力してください。空欄でデフォルトに戻ります。',
    }

    function formLabels(t) {
      return {
        unavailable: t('unavailable'),
        readOnly: t('readOnly'),
        saveFailed: t('saveFailed'),
        save: t('save'),
        saving: t('saving'),
      }
    }

    // Accept only http(s) URLs; an empty draft clears the override and falls
    // back to the composed default.
    const baseUrlSpec = {
      ...settingsTextField('baseUrl'),
      parse(text) {
        const trimmed = text.trim()
        if (trimmed === '') return { kind: 'clear' }
        try {
          const url = new URL(trimmed)
          if (url.protocol === 'http:' || url.protocol === 'https:') {
            return { kind: 'set', value: trimmed }
          }
        } catch {
          // fall through to the invalid result
        }
        return undefined
      },
    }

    class RustxngFormController {
      constructor(scope) {
        this.form = new SettingsFormModel(scope, [baseUrlSpec])
        this.store = this.form.bind(() => ({
          ...this.form.shell(),
          baseUrl: this.form.field('baseUrl'),
        }))
      }

      inject() {
        return { hooks: { rustxngBaseUrl: this.store }, ...this.form.actions() }
      }

      dispose() {
        this.form.dispose()
      }
    }

    function RustxngForm(props) {
      const { t, edit, resetField } = props
      const state = props.useRustxngBaseUrl((snapshot) => snapshot)
      const onEdit = React.useCallback((text) => edit('baseUrl', text), [edit])
      const onReset = React.useCallback(() => resetField('baseUrl'), [resetField])
      if (props.view === 'summary') return t('description')
      const disabled = !state.writable
      return React.createElement(
        SettingsForm,
        {
          labels: formLabels(t),
          state,
          onSave: props.save,
          onDiscard: props.discard,
        },
        React.createElement(SettingsValueField, {
          id: 'plugin-config-rustxng-base-url',
          label: t('baseUrl'),
          hint: t('baseUrlHint'),
          overriddenLabel: t('overridden'),
          resetLabel: t('reset'),
          invalidLabel: t('invalidUrl'),
          disabled,
          ...state.baseUrl,
          onEdit,
          onReset,
        }),
      )
    }

    const inject = ['slots', 'locale', 'configForms']

    function apply(ctx) {
      const t = ctx.locale.bind(NS)
      ctx.effect(() => ctx.locale.register(NS, { en, ja }), 'rustxng-local: dictionaries')
      const controller = new RustxngFormController(ctx.configForms.get(CONFIG_NS))
      ctx.effect(() => () => controller.dispose(), 'rustxng-local: form subscriptions')
      ctx.effect(
        () => ctx.configForms.whileServed([CONFIG_NS], () => ctx.slots.inject('plugins.row.config', () => ctx.slots.register({
          name: 'plugins.row.config',
          key: ROW_KEY,
          locale: NS,
          inject: () => controller.inject(),
        }, RustxngForm))),
        'rustxng-local: row configuration page',
      )
      void t
    }

    return { inject, apply }
  },
})
