# Offensive Dictionary: terms/*.yaml -> terms.json -> a static site on nginx.
#
# The build step validates every entry, so a broken term (a dead [[link]], a
# duplicate id, a Solo step in `seen`) fails the build instead of shipping.
#
#   docker compose up -d --build

FROM python:3.12-alpine AS build
RUN pip install --no-cache-dir pyyaml==6.0.2
WORKDIR /src
COPY build.py .
COPY terms/ terms/
RUN python build.py terms /out/terms.json

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY site/ /usr/share/nginx/html/
COPY --from=build /out/terms.json /usr/share/nginx/html/terms.json
