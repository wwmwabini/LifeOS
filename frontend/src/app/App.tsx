/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppProviders } from './providers';
import { AppRouter } from './router';

export default function App() {
  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  );
}
