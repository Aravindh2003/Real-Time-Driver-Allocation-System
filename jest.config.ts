import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': 'ts-jest' },
  collectCoverageFrom: ['src/**/*.(t|j)s', '!src/main.ts', '!src/**/*.module.ts', '!src/database/migrations/**'],
  coverageDirectory: './coverage',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@common/(.*)$': '<rootDir>/src/common/$1',
    '^@config/(.*)$': '<rootDir>/src/config/$1',
    '^@database/(.*)$': '<rootDir>/src/database/$1',
    '^@redis/(.*)$': '<rootDir>/src/redis/$1',
    '^@modules/(.*)$': '<rootDir>/src/modules/$1',
    '^@logger/(.*)$': '<rootDir>/src/logger/$1',
    '^@events/(.*)$': '<rootDir>/src/events/$1',
  },
};

export default config;
