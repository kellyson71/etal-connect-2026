#!/usr/bin/env python3
"""Gera uma sessão nova do SUAP e manda para o servidor do ETAL Connect (plano B do login automático).

Abre o login do SUAP numa janela do Chromium. Usuário e senha vêm de ~/.config/etal/suap.env, se o arquivo existir
(ETAL_SUAP_ORG_USUARIO=... e ETAL_SUAP_ORG_SENHA=...); senão, digite na janela. Resolva o captcha ou o código se o
SUAP pedir e entre. Assim que o SUAP abrir, o cookie `sessionid` vai ao servidor por SSH, pela entrada padrão (não
aparece em tela, nem no histórico, nem na lista de processos), e o servidor confere no SUAP antes de guardar.

    python3 scripts/suap/suap-cookie.py            # produção (ssh com ~/.ssh/etal_deploy)
    python3 scripts/suap/suap-cookie.py --local    # API local: roda o comando no backend/ com o ETAL_BANCO do shell
"""
import argparse
import os
import subprocess
import sys
from pathlib import Path

SUAP = 'https://suap.ifrn.edu.br'
EVENTO = 10301
SSH = ['ssh', '-o', 'BatchMode=yes', '-i', str(Path.home() / '.ssh/etal_deploy'), 'ubuntu@etal-app.nadic.com.br',
       'docker exec -i deploy-api-1 python -m app.suap_sincronia salvar']
BACKEND = Path(__file__).resolve().parents[2] / 'backend'


def credenciais() -> tuple[str, str]:
    arq = Path.home() / '.config/etal/suap.env'
    vals = {}
    if arq.exists():
        for linha in arq.read_text().splitlines():
            if '=' in linha and not linha.lstrip().startswith('#'):
                k, v = linha.split('=', 1)
                vals[k.strip()] = v.strip().strip('"\'')
    return vals.get('ETAL_SUAP_ORG_USUARIO', ''), vals.get('ETAL_SUAP_ORG_SENHA', '')


def pegar_cookie() -> str:
    from playwright.sync_api import sync_playwright

    usuario, senha = credenciais()
    with sync_playwright() as p:
        try:  # o Chrome instalado; sem ele, o Chromium do Playwright (playwright install chromium)
            nav = p.chromium.launch(headless=False, channel='chrome')
        except Exception:
            nav = p.chromium.launch(headless=False)
        ctx = nav.new_context(locale='pt-BR', viewport={'width': 900, 'height': 760})
        pg = ctx.new_page()
        pg.goto(f'{SUAP}/accounts/login/?next=/eventos/participantes/{EVENTO}/')
        if usuario:
            pg.fill('input[name=username]', usuario)
        if senha:
            pg.fill('input[name=password]', senha)
            if not pg.is_visible('#captcha-row'):
                pg.click('form.form-login [type=submit]')
        print('Entre no SUAP na janela que abriu (resolva o captcha ou o código, se pedir)…', flush=True)
        pg.wait_for_url(lambda u: '/accounts/login' not in u, timeout=5 * 60 * 1000)
        sid = next((c['value'] for c in ctx.cookies(SUAP) if c['name'] == 'sessionid'), '')
        # sem "Sair": sair no SUAP mataria a sessão que acabou de ser criada
        nav.close()
    if not sid:
        sys.exit('O SUAP abriu, mas sem cookie de sessão. Tente de novo.')
    return sid


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--local', action='store_true', help='manda para a API local em vez da produção')
    a = ap.parse_args()
    sid = pegar_cookie()
    if a.local:
        cmd = [str(BACKEND / '.venv/bin/python'), '-m', 'app.suap_sincronia', 'salvar']
        r = subprocess.run(cmd, input=sid + '\n', text=True, cwd=BACKEND, env=os.environ, capture_output=True)
    else:
        r = subprocess.run(SSH, input=sid + '\n', text=True, capture_output=True)
    print((r.stdout or r.stderr).strip())
    sys.exit(r.returncode)


if __name__ == '__main__':
    main()
