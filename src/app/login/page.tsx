export default function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <main className="login">
      <section className="card">
        <p className="eyebrow">Acceso privado</p>
        <h1>RH Assistant</h1>
        <p className="subtitle">Ingresa la contraseña administrativa para revisar pendientes y conectar cuentas.</p>
        {searchParams.error ? <p className="badge warn">Contraseña incorrecta</p> : null}
        <form action="/api/auth/login" method="post">
          <label htmlFor="password">Contraseña</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
          <button type="submit">Entrar</button>
        </form>
      </section>
    </main>
  );
}
