# Microservices CI/CD Stack

[![CI](https://github.com/bhavya-dabas/microservices-cicd-stack/actions/workflows/ci.yml/badge.svg)](https://github.com/bhavya-dabas/microservices-cicd-stack/actions/workflows/ci.yml)

A React frontend, an Express API and MongoDB behind an NGINX proxy. The app
itself is a small sign-up and login demo. The focus is on packaging it in
hardened containers, testing the whole stack on every change, and deploying it
with an automatic rollback.

![Home page showing that the API and database are healthy](docs/home.png)

## How it works

```mermaid
flowchart LR
    user([Browser]) -->|HTTP or HTTPS| proxy[NGINX proxy]
    subgraph web [web network]
        proxy -->|/| frontend[React files<br>served by NGINX]
        proxy -->|/api/| backend[Express API]
    end
    subgraph data [data network, no outside access]
        backend --> mongo[(MongoDB)]
    end
```

- **One way in.** Only the proxy publishes ports. MongoDB is on an internal
  network that the proxy and frontend cannot reach.
- **Small attack surface.** The API runs on a distroless image: no shell, no
  package manager, a non-root user, a read-only file system and no Linux
  capabilities.
- **Health checks that mean something.** The API reports ready only when it can
  reach the database, and containers start in that order.
- **Secrets stay out of the code.** A script generates them into an ignored
  `.env` file, and the stack refuses to start without them. (Early commits
  contain sample values, so always generate your own.)

## Run it

You need Docker with Compose 2.24 or later.

```bash
git clone https://github.com/bhavya-dabas/microservices-cicd-stack.git
cd microservices-cicd-stack
./scripts/init-env.sh
docker compose up --build --wait
./scripts/smoke-test.sh
```

`init-env.sh` creates `.env` with random secrets. `smoke-test.sh` is optional
and checks every layer from outside.

Open <http://localhost:8080>. To stop, run `docker compose down`, and add
`--volumes` to delete the data too.

## Pipeline

```mermaid
flowchart LR
    push[Push or<br>pull request] --> tests[API and<br>frontend tests]
    tests --> stack[Build the stack<br>and smoke-test it]
    stack -->|main only| registry[Publish images<br>tagged by commit]
    registry -->|started by hand| deploy[Deploy]
    deploy -->|healthy| done([Live])
    deploy -->|unhealthy| rollback([Previous version<br>restored])
```

[`ci.yml`](.github/workflows/ci.yml) publishes the same images it has just
tested to GitHub Container Registry.

[`deploy.sh`](scripts/deploy.sh) starts the chosen version and waits for its
health checks. If they fail, it starts the previous version again, with that
version's Compose files, and exits with an error. To see this on your own
machine, build a working version and one whose API exits at once:

```bash
docker compose down
image=ghcr.io/bhavya-dabas/microservices-cicd-stack
mkdir -p certs
openssl req -x509 -newkey rsa:2048 -nodes -days 7 -subj /CN=localhost \
  -keyout certs/privkey.pem -out certs/fullchain.pem
chmod 644 certs/privkey.pem

for part in proxy backend frontend; do
  docker tag "${image}-${part}:local" "${image}-${part}:good"
  docker tag "${image}-${part}:local" "${image}-${part}:broken"
done
printf 'FROM %s-backend:local\nCMD ["-e", "process.exit(1)"]\n' "$image" \
  | docker build -t "${image}-backend:broken" -

SKIP_PULL=1 ./scripts/deploy.sh good
SKIP_PULL=1 ./scripts/deploy.sh broken
```

The last command ends with "Rolled back to good." These commands use ports 80
and 443, and a throwaway certificate.

## Deploy to a server

1. On a Linux server with Docker, clone this repository into the deploy user's
   home folder and run `./scripts/init-env.sh`.
2. Get a certificate. This also sets up renewal, which stops the proxy for a
   few seconds because Certbot needs port 80:

   ```bash
   sudo certbot certonly --standalone -d example.com \
     --pre-hook "docker stop microservices-cicd-stack-proxy-1 || true" \
     --deploy-hook "$PWD/scripts/install-cert.sh" \
     --post-hook "docker start microservices-cicd-stack-proxy-1 || true"
   ```
3. Make the three published images public, or log the server in to `ghcr.io`.
4. Add the secrets `VM_HOST`, `VM_USER`, `VM_SSH_KEY` and `VM_KNOWN_HOSTS` to
   the repository, then run the **Deploy** workflow with a commit SHA.

## API

| Method and path | Needs login | Purpose |
| --- | --- | --- |
| `POST /api/user/signup` | No | Create an account |
| `POST /api/user/login` | No | Get a token that lasts one hour |
| `GET /api/user/profile` | Yes | Read your own account |
| `POST /api/user/update-password` | Yes | Change your password |
| `GET /api/health/live` | No | The process is running |
| `GET /api/health/ready` | No | The process can reach the database |

Send the token as `Authorization: Bearer <token>`.

## Develop

```bash
docker run -d --rm --name test-mongo -p 27017:27017 mongo:7.0
(cd backend && npm ci && TEST_MONGO_URI=mongodb://localhost:27017 npm test)
docker stop test-mongo
(cd frontend && npm ci && npm test)
```

Without `TEST_MONGO_URI`, the API tests that need a database are skipped.

## Limits

- It runs on one server, so replacing a container causes a few seconds of
  downtime.
- The login token is kept in the browser's `localStorage`, where a script
  injected into the page could read it.
- Changing a password does not cancel tokens already issued. They expire within
  an hour.
- There are no database backups and no monitoring.

## Background and credits

This began as a hackathon project: take a given MERN application and do the
DevOps work on a server lent by the organisers. That server has been switched
off, so there is no live demo. A
[recording from the hackathon](https://drive.google.com/drive/folders/1PTG5pkvtW6qDUqfMwOdmwO7SV-j5WHCA?usp=sharing)
shows the original deployment.

The application was based on Karan Jagtiani's
[MERN Docker Production Boilerplate](https://github.com/KaranJagtiani/MERN-Docker-Production-Boilerplate).
It has since been rewritten, and his copyright notice is kept in the
[MIT licence](LICENSE).
