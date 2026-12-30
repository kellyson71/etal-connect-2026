"""O link que dá acesso ao Dia do evento: o mesmo a cada cópia, e morto depois de desligado."""
from conftest import entrar


def _dia(api):
    r = api.post('/api/org/convites/dia', json={})
    assert r.status_code == 200, r.text
    return r.json()


def test_o_link_do_dia_e_o_mesmo_ate_desligar(app_cliente):
    entrar(app_cliente, org=True)
    a, b = _dia(app_cliente), _dia(app_cliente)
    assert a['url'] == b['url'] and a['papel'] == 'monitor'
    lista = app_cliente.get('/api/org/convites').json()
    assert [c['id'] for c in lista if c['doDia']] == [a['id']] and 'url' not in lista[0]
    token = a['url'].rsplit('/', 1)[1]
    assert app_cliente.get(f'/api/convites/{token}').json()['papel'] == 'monitor'

    assert app_cliente.delete(f"/api/org/convites/{a['id']}").status_code == 204
    assert app_cliente.get(f'/api/convites/{token}').status_code == 404
    novo = _dia(app_cliente)
    assert novo['url'] != a['url']
    app_cliente.delete(f"/api/org/convites/{novo['id']}")
