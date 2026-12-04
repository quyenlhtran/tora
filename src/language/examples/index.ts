import intersectionExample from './intersection-subset.txt?raw'
import unionExample from './union-introduction.txt?raw'
import fourSetUnionExample from './four-set-union.txt?raw'
import eightSetMembershipExample from './eight-set-membership.txt?raw'
import setDifferenceExample from './set-difference.txt?raw'
import doubleContainmentExample from './double-containment.txt?raw'
import setEqualityExample from './set-equality.txt?raw'
import distributivityExample from './distributivity.txt?raw'
import deMorganExample from './de-morgan.txt?raw'
import subsetChainExample from './subset-chain.txt?raw'
import membershipExample from './membership.txt?raw'
import complementExample from './complement.txt?raw'

export { intersectionExample, unionExample }

export const examples = {
  'Intersection subset': intersectionExample,
  'Union definition': unionExample,
  'Four-set union': fourSetUnionExample,
  'Eight-set membership': eightSetMembershipExample,
  'Set difference': setDifferenceExample,
  'Double containment': doubleContainmentExample,
  'Set equality': setEqualityExample,
  Distributivity: distributivityExample,
  "De Morgan's law": deMorganExample,
  'Subset chain': subsetChainExample,
  Membership: membershipExample,
  Complement: complementExample,
}

export type ExampleName = keyof typeof examples

export const exampleFileNames: Record<ExampleName, string> = {
  'Intersection subset': 'intersection-subset.txt',
  'Union definition': 'union-introduction.txt',
  'Four-set union': 'four-set-union.txt',
  'Eight-set membership': 'eight-set-membership.txt',
  'Set difference': 'set-difference.txt',
  'Double containment': 'double-containment.txt',
  'Set equality': 'set-equality.txt',
  Distributivity: 'distributivity.txt',
  "De Morgan's law": 'de-morgan.txt',
  'Subset chain': 'subset-chain.txt',
  Membership: 'membership.txt',
  Complement: 'complement.txt',
}

export interface ProofFile {
  id: string
  fileName: string
  source: string
  exampleName?: ExampleName
}

const compilerCaseSources = import.meta.glob('../../../tests/compiler-cases/**/*.txt', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

const exampleFiles: ProofFile[] = (Object.keys(examples) as ExampleName[]).map((exampleName) => ({
  id: `example:${exampleFileNames[exampleName]}`,
  fileName: exampleFileNames[exampleName],
  source: examples[exampleName],
  exampleName,
}))

const compilerCaseFiles: ProofFile[] = Object.entries(compilerCaseSources)
  .map(([path, source]) => ({
    id: `case:${path}`,
    fileName: path.split('/').at(-1) ?? path,
    source,
  }))
  .sort((left, right) => left.fileName.localeCompare(right.fileName, undefined, { numeric: true }))

/** Every bundled proof file available in the editor's scrollable file selector. */
export const proofFiles: ProofFile[] = [...exampleFiles, ...compilerCaseFiles]

export const exampleFileIds: Record<ExampleName, string> = Object.fromEntries(
  exampleFiles.map(({ exampleName, id }) => [exampleName, id]),
) as Record<ExampleName, string>
