import { VariantResponse } from './type';
import { WithPage } from './variants-types';

export function sortVariantsAndDataByDisplayNameMatch(
  variants: WithPage<VariantResponse>[],
  searchStrings: string[],
): WithPage<VariantResponse>[] {
  // Create a deep copy to avoid mutating the original array
  const sortedVariants = JSON.parse(JSON.stringify(variants));

  // Helper function to count matches in a displayName
  const countMatches = (displayName: string): number => {
    const lowerDisplayName = displayName.toLowerCase();
    return searchStrings.filter((searchString) =>
      lowerDisplayName.includes(searchString.toLowerCase()),
    ).length;
  };

  // Step 1: Sort data items within each variant by match count (descending)
  sortedVariants.forEach((variant: WithPage<VariantResponse>) => {
    variant.data.sort((a: VariantResponse, b: VariantResponse) => {
      const matchesA = countMatches(a.displayName);
      const matchesB = countMatches(b.displayName);

      // Sort by match count (higher first)
      if (matchesA !== matchesB) {
        return matchesB - matchesA;
      }

      // If match counts are equal, sort alphabetically by displayName
      return a.displayName.localeCompare(b.displayName);
    });
  });

  // Step 2: Sort variants based on the highest match count from their data array
  sortedVariants.sort((a: WithPage<VariantResponse>, b: WithPage<VariantResponse>) => {
    // Get the highest match count from each variant's data array
    const maxMatchesA = Math.max(...a.data.map((item) => countMatches(item.displayName)));
    const maxMatchesB = Math.max(...b.data.map((item) => countMatches(item.displayName)));

    // Sort by highest match count (descending)
    if (maxMatchesA !== maxMatchesB) {
      return maxMatchesB - maxMatchesA;
    }

    // If highest match counts are equal, compare total matches across all items
    const totalMatchesA = a.data.reduce((sum, item) => sum + countMatches(item.displayName), 0);
    const totalMatchesB = b.data.reduce((sum, item) => sum + countMatches(item.displayName), 0);

    if (totalMatchesA !== totalMatchesB) {
      return totalMatchesB - totalMatchesA;
    }

    // If still equal, sort by the highest displayName alphabetically
    const bestDisplayNameA = a.data[0]?.displayName || '';
    const bestDisplayNameB = b.data[0]?.displayName || '';
    return bestDisplayNameA.localeCompare(bestDisplayNameB);
  });

  return sortedVariants;
}
