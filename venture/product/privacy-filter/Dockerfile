# The weights are in the image: a start never downloads them, and the running service can't.
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY model.ts places.ts weights.ts server.ts ./
ARG MODEL_REVISION=7ffa9a043d54d1be65afb281eddf0ffbe629385b
ENV MODEL_REVISION=$MODEL_REVISION
RUN npm run weights
ENV HOST=0.0.0.0 PORT=8790 NODE_ENV=production
USER node
EXPOSE 8790
CMD ["node", "server.ts"]
