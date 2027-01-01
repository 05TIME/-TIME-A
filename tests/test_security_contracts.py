from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return (ROOT / path).read_text(encoding='utf-8')


def test_dynamic_routes_await_next_params():
    for path in [
        'packages/app/app/api/commands/[id]/execute/route.js',
        'packages/app/app/api/commands/[id]/resume/route.js',
        'packages/app/app/api/business-actions/[id]/approve/route.js',
        'packages/app/app/api/business-actions/[id]/execute/route.js',
    ]:
        source = read(path)
        assert 'await params' in source
        assert 'params.id' not in source


def test_sensitive_routes_require_auth_or_worker_secret():
    assert 'requireBusinessMember' in read('packages/app/app/api/command-center/actions/route.js')
    assert 'requireBusinessMember' in read('packages/app/app/api/content/manager/route.js')
    assert 'requireBusinessMember' in read('packages/app/app/api/revenue/record/route.js')
    assert 'requireBusinessMember' in read('packages/app/app/api/business-actions/route.js')
    assert 'workerAuthorized' in read('packages/app/app/api/adapters/simulation/route.js')
    assert 'WHATSAPP_APP_SECRET' in read('packages/app/app/api/webhooks/whatsapp/route.js')
    assert 'x-hub-signature-256' in read('packages/app/app/api/webhooks/whatsapp/route.js')


def test_internal_execute_calls_do_not_trust_origin_header():
    source = read('packages/app/app/api/commands/route.js')
    assert "request.headers.get('origin')" not in source
    assert 'getInternalAppUrl' in source


def test_worker_secret_is_sent_only_to_validated_internal_adapters():
    source = read('packages/app/app/api/business-actions/[id]/execute/route.js')
    auth = read('packages/app/app/lib/auth.js')
    assert 'isInternalAdapterUrl' in source
    assert 'isInternalAdapterUrl' in auth
    assert "adapterHeaders['x-timeoe-worker-secret'] = process.env.TIMEOE_WORKER_SECRET" in source
    assert "if (process.env.TIMEOE_WORKER_SECRET) adapterHeaders['x-timeoe-worker-secret']" not in source
    assert "parsed.pathname.startsWith('/api/adapters/')" in auth
