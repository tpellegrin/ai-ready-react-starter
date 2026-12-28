import {
  choiceParam,
  useSearchCriteria,
  type SearchDefinition,
} from 'globals/navigation/searchCriteria';

import { RESOURCE_FILTERS, type ResourceFilter } from 'features/resources';

const definition: SearchDefinition<{ status: ResourceFilter }> = {
  status: choiceParam(RESOURCE_FILTERS, 'all'),
};

/**
 * The list filter is shareable navigation state, so it lives in the URL
 * (`?status=archived`); each choice is a step that Back undoes.
 */
export const useResourceFilterParam = () => {
  const { criteria, setCriteria } = useSearchCriteria(definition);
  return {
    filter: criteria.status,
    setFilter: (status: ResourceFilter) => setCriteria({ status }),
  };
};
