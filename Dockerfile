FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js prompts.js calc.js google.js lookup.js live.js image.js search.js hear.js business.js truth.js research.js guard.js ./
COPY facts/facts.json facts/guide.json ./facts/
COPY businesses ./businesses
COPY public ./public
RUN mkdir data && chown node data
USER node
ENV PORT=3000 NODE_ENV=production
EXPOSE 3000
CMD ["node","server.js"]
