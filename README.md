# Cofre 2027

App de bolso para o controle do mês: o que entrou, o que saiu, o que foi guardado e quanto falta para cada meta.

Abrir: https://kaleb-nunes.github.io/cofre-2027/

- **Android:** abra no Chrome → ⋮ → **Instalar app**. Ele vai para a gaveta de apps, abre em tela cheia e funciona sem internet.
- **Os dados ficam só no celular** (localStorage). Nada vai para servidor, nem para este repositório.
- **Configuração pessoal** entra por um link `#config=...` (o trecho depois do `#` não sai do aparelho) ou restaurando um backup. O código não tem dado pessoal.
- **Backup:** Mais → Salvar backup, uma vez por mês. Sem backup, desinstalar o app ou limpar os dados do Chrome apaga tudo.

## Arquivos

- `index.html`: telas e estilos.
- `app.js`: cálculos, alertas, gráficos e armazenamento.
- `sw.js`: cache offline (só os arquivos do app).
- `manifest.webmanifest` e ícones: instalação no Android.
- `fonts/`: Hanken Grotesk (licença OFL, em `fonts/OFL.txt`), servida daqui para funcionar sem internet.
